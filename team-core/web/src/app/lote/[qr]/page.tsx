import { PublicBatchView } from '@/modules/batches/public-batch-view';

export default async function PublicBatchPage({
  params,
}: {
  params: Promise<{ qr: string }>;
}) {
  const { qr } = await params;
  return <PublicBatchView qr={decodeURIComponent(qr)} />;
}
