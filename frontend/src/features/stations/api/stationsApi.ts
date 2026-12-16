import { baseApi } from "../../admin/api/baseApi";
import { listTotal } from "../../admin/api/listTotal";

export type Station = {
  id: string;
  name: string;
  code: string | null;
  city: string | null;
  state?: string | null;
  // Postgres can return decimals as strings, so both are accepted.
  latitude?: number | string | null;
  longitude?: number | string | null;
  /** Missing on older servers; a station is treated as active unless this is false. */
  status?: boolean | null;
  note?: string | null;
  rating?: number | string | null;
  created_at?: string | null;
};

/** Fields accepted by POST /stations. */
export type StationInput = {
  name: string;
  code: string;
  city: string;
  state: string;
  latitude?: number;
  longitude?: number;
  status?: boolean;
};
export type StationChanges = Partial<Omit<StationInput, "latitude" | "longitude">> & { latitude?: number | null; longitude?: number | null; note: string };

type StationList = {
  stations: Station[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

type StationResponse = { success: boolean; data: Station };

export const stationsApi = baseApi.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getStations: builder.query<Station[], { page?: number; limit?: number } | void>({
      query: (arg) => ({
        url: "/stations",
        method: "GET",
        params: { page: arg?.page ?? 1, limit: arg?.limit ?? 100 },
      }),
      transformResponse: (response: { success: boolean; data: StationList }) => response.data?.stations ?? [],
      providesTags: (result) =>
        result
          ? [
              ...result.map((station) => ({ type: "Station" as const, id: station.id })),
              { type: "Station" as const, id: "LIST" },
            ]
          : [{ type: "Station" as const, id: "LIST" }],
    }),

    getAllStations: builder.query<Station[], void>({
      async queryFn(_arg, _api, _extraOptions, baseQuery) {
        const all: Station[] = [];
        const limit = 100;
        let page = 1;
        let totalPages: number | undefined;

        while (totalPages == null || page <= totalPages) {
          const response = await baseQuery({ url: "/stations", method: "GET", params: { page, limit } });
          if (response.error) return { error: response.error };
          const data = (response.data as { data?: StationList } | undefined)?.data;
          const batch = data?.stations ?? [];
          all.push(...batch);
          totalPages = data?.pagination?.totalPages ?? (batch.length < limit ? page : undefined);
          if (!batch.length) break;
          page += 1;
        }

        return { data: all };
      },
      providesTags: (result) => result
        ? [...result.map((station) => ({ type: "Station" as const, id: station.id })), { type: "Station" as const, id: "LIST" }]
        : [{ type: "Station" as const, id: "LIST" }],
    }),

    /** Total stations, read from the server's pagination (one row is fetched). */
    getStationsTotal: builder.query<number, void>({
      query: () => ({ url: "/stations", method: "GET", params: { page: 1, limit: 1 } }),
      transformResponse: (response: unknown) => listTotal(response),
      providesTags: [{ type: "Station" as const, id: "LIST" }],
    }),

    createStation: builder.mutation<Station, StationInput>({
      query: (body) => ({ url: "/stations", method: "POST", body }),
      transformResponse: (response: StationResponse) => response.data,
      invalidatesTags: [{ type: "Station", id: "LIST" }],
    }),

    updateStation: builder.mutation<Station, { id: string; changes: StationChanges }>({
      query: ({ id, changes }) => ({ url: `/stations/${encodeURIComponent(id)}`, method: "PATCH", body: changes }),
      transformResponse: (response: StationResponse) => response.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Station", id },
        { type: "Station", id: "LIST" },
      ],
    }),

  }),
});

export const {
  useGetStationsQuery,
  useGetAllStationsQuery,
  useGetStationsTotalQuery,
  useCreateStationMutation,
  useUpdateStationMutation,
} = stationsApi;
