import RequestDetail from "./request-detail";

export default async function Page({ params }) {
  const { id } = await params;
  return <RequestDetail id={id} />;
}
