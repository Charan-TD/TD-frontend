"use client";

import { useState, type ReactNode } from "react";
import { PageFooter } from "../../admin/components/PageFooter";
import { PeriodFilter, PeriodPresetFilter, periodDate } from "../../admin/components/PeriodFilter";
import { resolvePeriod, type Period } from "../../admin/models/dashboardPeriod";
import { errorMessage } from "../../admin/views/approvalShared";
import { BarRows, COLORS, LineChart } from "../charts";
import { useRestaurantSummaryQuery, useTopRestaurantsQuery, useRestaurantBreakdownQuery, useRestaurantStationsQuery, useRestaurantOptionsQuery, useSalesSummaryQuery, useSalesTrendQuery, useSalesMoneyQuery, useSalesDailyQuery, useStationSummaryQuery, useTopStationsQuery, useStationBreakdownQuery, useStationOptionsQuery, useStationTimeDistributionQuery, type RestaurantPeriod, type StationPeriod } from "../analyticsApi";

const money = (value: number | null | undefined) => value == null ? "Unavailable" : `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const number = (value: number | null | undefined, suffix = "") => value == null ? "Unavailable" : `${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}${suffix}`;
const restaurantPeriods: [RestaurantPeriod, string][] = [["7d", "Last 7 days"], ["15d", "Last 15 days"], ["30d", "Last 30 days"], ["quarter", "Quarter"], ["half_year", "Half year"], ["1y", "Last year"]];
const stationPeriods: [StationPeriod, string][] = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["15d", "Last 15 days"], ["30d", "Last 30 days"], ["this_month", "This month"], ["last_month", "Last month"], ["quarter", "Quarter"], ["half_year", "Half year"], ["1y", "Last year"]];
const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const indiaToday = () => { const [year, month, day] = todayInIndia().split("-").map(Number); return new Date(year, month - 1, day); };
function downloadCsv(rows: (string | number | null)[][]) {
  const csv = rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "sales-report.csv"; link.click(); URL.revokeObjectURL(url);
}

type Query<T> = { currentData?: T; isFetching: boolean; isError: boolean; error?: unknown; refetch: () => unknown };
function Result<T>({ query, children }: { query: Query<T>; children: (data: T) => ReactNode }) {
  if (query.isError) return <div className="api-state api-state--error" role="alert">Unable to load this report. {errorMessage(query.error)} <button type="button" onClick={() => void query.refetch()}>Retry</button></div>;
  if (!query.currentData) return <div className="api-state" role="status">Loading…</div>;
  return <div aria-busy={query.isFetching}>{children(query.currentData)}</div>;
}
function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) { return <section className="td-perf-card"><header className="td-an-card-head"><h3>{title}{note && <small>{note}</small>}</h3></header>{children}</section>; }
function Tiles({ items }: { items: { label: string; value: string; note?: string }[] }) { return <div className="td-perf-tiles td-perf-tiles--four">{items.map(item => <div key={item.label}><small>{item.label}</small><strong>{item.value}</strong>{item.note && <span>{item.note}</span>}</div>)}</div>; }
function StationSelect({ value, onChange, options, disabled }: { value: string; onChange: (v: string) => void; options: { station_id: string; station_name: string }[]; disabled?: boolean }) { return <label className="td-select"><select aria-label="Station" value={value} onChange={e => onChange(e.target.value)} disabled={disabled}><option value="all">All stations</option>{options.map(s => <option key={s.station_id} value={s.station_id}>{s.station_name}</option>)}</select></label>; }
function Table({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) { return <div className="td-table-scroll"><table className="td-table"><thead><tr>{headings.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table>{!rows.length && <div className="api-state">No data for this period.</div>}</div>; }
function Sort({ value, onChange, choices }: { value: string; onChange: (v: string) => void; choices: [string, string][] }) { return <label className="td-select"><select aria-label="Sort by" value={value} onChange={e => onChange(e.target.value)}>{choices.map(([v, l]) => <option value={v} key={v}>Sort: {l}</option>)}</select></label>; }
function Direction({ value, onChange }: { value: "asc" | "desc"; onChange: (v: "asc" | "desc") => void }) { return <label className="td-select"><select aria-label="Sort direction" value={value} onChange={e => onChange(e.target.value as "asc" | "desc")}><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>; }

export function RestaurantReport() {
  const [station, setStation] = useState("all"), [restaurant, setRestaurant] = useState("all");
  const [period, setPeriod] = useState<RestaurantPeriod>("7d");
  const [page, setPage] = useState(1), [sort, setSort] = useState("sales");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const filters = { station_id: station, restaurant_id: restaurant, period };
  const stations = useRestaurantStationsQuery(), options = useRestaurantOptionsQuery({ station_id: station });
  const summary = useRestaurantSummaryQuery(filters), top = useTopRestaurantsQuery(filters);
  const breakdown = useRestaurantBreakdownQuery({ ...filters, page, limit: 20, sort_by: sort, sort_order: direction });
  return <section className="td-perf"><header className="td-perf-head"><p>Restaurant sales and orders · rolling periods in Asia/Kolkata</p><div className="td-perf-filters">
    <StationSelect value={station} onChange={v => { setStation(v); setRestaurant("all"); setPage(1); }} options={stations.currentData?.stations ?? []} disabled={stations.isFetching || stations.isError} />
    <label className="td-select"><select aria-label="Restaurant" value={restaurant} disabled={options.isFetching || options.isError} onChange={e => { setRestaurant(e.target.value); setPage(1); }}><option value="all">All restaurants</option>{options.currentData?.restaurants.map(r => <option key={r.restaurant_id} value={r.restaurant_id}>{r.restaurant_name}</option>)}</select></label>
    <PeriodPresetFilter value={period} options={restaurantPeriods} onChange={value => { setPeriod(value as RestaurantPeriod); setPage(1); }} />
  </div></header>
  {stations.isError && <Result query={stations}>{() => null}</Result>}{options.isError && <Result query={options}>{() => null}</Result>}
  <Result query={summary}>{d => <Tiles items={[{ label: "Orders", value: number(d.orders) }, { label: "Gross sales", value: money(d.gross_sales) }, { label: "Average sales per day", value: money(d.average_sales_per_day) }, { label: "Restaurants with orders", value: `${number(d.restaurants_with_orders)} / ${number(d.total_restaurants)}` }]} />}</Result>
  <Card title="Top restaurants" note="Up to nine, by gross sales"><Result query={top}>{d => d.restaurants.length ? <BarRows rows={d.restaurants.map(r => ({ label: r.restaurant_name, value: r.gross_sales, text: money(r.gross_sales) }))} /> : <div className="api-state">No restaurants for this period.</div>}</Result></Card>
  <div className="td-table-card"><div className="td-table-card-head"><h3>Restaurant breakdown</h3><div className="td-perf-filters"><Sort value={sort} onChange={v => { setSort(v); setPage(1); }} choices={[["sales","Sales"],["orders","Orders"],["cancelled","Cancelled"],["rating","Rating"],["restaurant_name","Name"]]} /><Direction value={direction} onChange={v => { setDirection(v); setPage(1); }} /></div></div><Result query={breakdown}>{d => <><Table headings={["Restaurant", "Orders", "Gross sales", "Cancelled", "Rating"]} rows={d.restaurants.map(r => [r.restaurant_name, number(r.orders), money(r.gross_sales), number(r.cancelled), number(r.rating)])} />{d.pagination.total_records > 0 && <PageFooter page={d.pagination.page} totalPages={d.pagination.total_pages} total={d.pagination.total_records} pageSize={d.pagination.limit} shown={d.restaurants.length} noun="restaurants" onChange={setPage} disabled={breakdown.isFetching} />}</>}</Result></div>
  </section>;
}

export function StationReport() {
  const [station, setStation] = useState("all"), [period, setPeriod] = useState<StationPeriod>("this_month");
  const [page, setPage] = useState(1), [sort, setSort] = useState("orders");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const filters = { station_id: station, period };
  const options = useStationOptionsQuery(), summary = useStationSummaryQuery(filters), top = useTopStationsQuery(filters);
  const breakdown = useStationBreakdownQuery({ ...filters, page, limit: 20, sort_by: sort, sort_order: direction });
  const distribution = useStationTimeDistributionQuery(filters);
  return <section className="td-perf td-station-report"><header className="td-perf-head"><p>Orders by delivery station · Asia/Kolkata</p><div className="td-perf-filters">
    <StationSelect value={station} onChange={v => { setStation(v); setPage(1); }} options={options.currentData?.stations ?? []} disabled={options.isFetching || options.isError} />
    <PeriodPresetFilter value={period} options={stationPeriods} onChange={value => { setPeriod(value as StationPeriod); setPage(1); }} />
  </div></header>{options.isError && <Result query={options}>{() => null}</Result>}
  <Result query={summary}>{d => <Tiles items={[{ label: "Orders", value: number(d.total_orders), note: d.orders_growth_percentage == null ? "Comparison unavailable" : `${number(d.orders_growth_percentage, "%")} vs previous period` }, { label: "Gross revenue", value: money(d.gross_revenue), note: d.revenue_growth_percentage == null ? "Comparison unavailable" : `${number(d.revenue_growth_percentage, "%")} vs previous period` }, { label: "Active restaurants", value: number(d.active_restaurants) }, { label: "Average delivery time", value: d.avg_delivery_time_minutes == null ? "Unavailable" : number(d.avg_delivery_time_minutes, " min"), note: `${number(d.total_stations)} stations` }]} />}</Result>
  <div className="td-an-pair"><Card title="Top stations" note="Up to six, by eligible orders"><Result query={top}>{d => d.stations.length ? <BarRows rows={d.stations.map(s => ({ label: s.station_name, value: s.orders, text: number(s.orders) }))} /> : <div className="api-state">No stations for this period.</div>}</Result></Card><Card title="Order outcomes by time" note="Placement time in Asia/Kolkata"><Result query={distribution}>{d => <><p className="td-analytics-hint">Includes cancelled and undelivered orders; excludes failed and pending orders.</p><Table headings={["Time", "Total", "Delivered", "Cancelled / undelivered", "Other"]} rows={d.time_blocks.map(t => [t.label, number(t.total_orders), number(t.delivered_orders), number(t.cancelled_undelivered_orders), number(t.other_orders)])} /></>}</Result></Card></div>
  <div className="td-table-card"><div className="td-table-card-head"><h3>Station breakdown</h3><div className="td-perf-filters"><Sort value={sort} onChange={v => { setSort(v); setPage(1); }} choices={[["orders","Orders"],["gross_revenue","Gross revenue"],["restaurants","Restaurants"],["cancelled","Cancelled"],["avg_delivery_time_minutes","Delivery time"],["station_name","Name"],["station_code","Code"]]} /><Direction value={direction} onChange={v => { setDirection(v); setPage(1); }} /></div></div><Result query={breakdown}>{d => <><Table headings={["Station", "Orders", "Gross revenue", "Restaurants", "Avg delivery", "Cancelled"]} rows={d.stations.map(s => [`${s.station_name} (${s.station_code})`, number(s.orders), money(s.gross_revenue), number(s.restaurants), s.avg_delivery_time_minutes == null ? "Unavailable" : number(s.avg_delivery_time_minutes, " min"), number(s.cancelled)])} />{d.pagination.total_records > 0 && <PageFooter page={d.pagination.page} totalPages={d.pagination.total_pages} total={d.pagination.total_records} pageSize={d.pagination.limit} shown={d.stations.length} noun="stations" onChange={setPage} disabled={breakdown.isFetching} />}</>}</Result></div>
  </section>;
}

export function SalesReport() {
  const [station, setStation] = useState("all");
  const [period, setPeriod] = useState<Period>(() => resolvePeriod("7d", indiaToday()));
  const start = periodDate(period.from), end = periodDate(period.to);
  const invalid = !start || !end || start > end;
  const filters = { station_id: station, start_date: start, end_date: end };
  const options = useStationOptionsQuery();
  const summary = useSalesSummaryQuery(filters, { skip: invalid }), trend = useSalesTrendQuery(filters, { skip: invalid });
  const moneyBreakdown = useSalesMoneyQuery(filters, { skip: invalid }), daily = useSalesDailyQuery(filters, { skip: invalid });
  return <section className="td-perf"><header className="td-perf-head"><p>Sales by delivery station · inclusive calendar dates in Asia/Kolkata</p><div className="td-perf-filters">
    <StationSelect value={station} onChange={setStation} options={options.currentData?.stations ?? []} disabled={options.isFetching || options.isError} />
    <PeriodFilter period={period} onChange={setPeriod} now={indiaToday()} />
    <button type="button" className="td-btn td-btn--primary" disabled={invalid || daily.isFetching || daily.isError || !daily.currentData} onClick={() => { if (daily.currentData) downloadCsv([["Date", "Orders", "Gross", "Discounts", "Refunds", "Commission", "Net sales"], ...daily.currentData.days.map(d => [d.date, d.orders, d.gross_sales, d.discounts, d.refunds, d.traindhaba_commission, d.net_sales])]); }}>Download report</button>
  </div></header>{options.isError && <Result query={options}>{() => null}</Result>}{invalid && <div className="api-state api-state--error" role="alert">Choose a valid start and end date.</div>}
  {!invalid && <><Result query={summary}>{d => <Tiles items={[{ label: "Gross sales", value: money(d.gross_sales), note: d.gross_sales_growth_percentage == null ? "Comparison unavailable" : `${number(d.gross_sales_growth_percentage, "%")} vs previous period` }, { label: "Net sales", value: money(d.net_sales) }, { label: "Commission earned", value: money(d.commission_earned) }, { label: "Average order value", value: money(d.avg_order_value), note: `${number(d.total_orders)} orders` }]} />}</Result>
  <Card title="Sales trend" note="Gross (green) and net (blue), per day"><Result query={trend}>{d => { if (!d.trend.length) return <div className="api-state">No sales for this period.</div>; const max = Math.max(...d.trend.map(x => x.gross_sales), 1); const top = Math.ceil(max / 4) * 4; const gross = { name: "Gross", color: COLORS.teal, values: d.trend.map(x => x.gross_sales) }; const net = d.trend.every(x => x.net_sales != null) ? [{ name: "Net", color: COLORS.blue, values: d.trend.map(x => x.net_sales as number) }] : []; return <>{!net.length && <p className="td-analytics-hint">Net sales are unavailable for some dates; see the daily breakdown.</p>}<LineChart labels={d.trend.map(x => x.date.slice(5))} labelEvery={Math.max(1, Math.ceil(d.trend.length / 8))} ticks={[0, top / 4, top / 2, top * 3 / 4, top]} format={money} series={[gross, ...net]} /></>; }}</Result></Card>
  <Card title="Where the money goes" note="Amounts and percentages as reported"><Result query={moneyBreakdown}>{d => <Table headings={["Component", "Amount", "Share of gross"]} rows={[["Restaurant earnings", money(d.restaurant_earnings.amount), number(d.restaurant_earnings.percentage, "%")], ["Commission", money(d.traindhaba_commission.amount), number(d.traindhaba_commission.percentage, "%")], ["Discounts", money(d.discounts.amount), number(d.discounts.percentage, "%")], ["Refunds", money(d.refunds.amount), number(d.refunds.percentage, "%")]]} />}</Result></Card>
  <div className="td-table-card"><div className="td-table-card-head"><h3>Daily sales breakdown</h3></div><Result query={daily}>{d => <Table headings={["Date", "Orders", "Gross", "Discounts", "Refunds", "Commission", "Net sales"]} rows={d.days.map(day => [day.date, number(day.orders), money(day.gross_sales), money(day.discounts), money(day.refunds), money(day.traindhaba_commission), money(day.net_sales)])} />}</Result></div></>}
  </section>;
}
