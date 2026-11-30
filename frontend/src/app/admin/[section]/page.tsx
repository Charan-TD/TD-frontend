import { App } from "../../../features/admin/App";
import { navigationSections } from "../../../features/admin/models/navigation";

export function generateStaticParams() {
  return navigationSections.map((item) => ({ section: item.section }));
}

export default function SectionPage() {
  return <App />;
}
