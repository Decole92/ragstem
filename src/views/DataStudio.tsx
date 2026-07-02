import IngestCard from '../components/IngestCard'
import RawTextCard from '../components/RawTextCard'
import CrawlerCard from '../components/CrawlerCard'
import DocumentLibrary from '../components/DocumentLibrary'

export default function DataStudio() {
  return (
    <div className="h-full overflow-y-auto p-8">
      <header className="mb-6">
        <h1 className="text-xl font-bold text-white">Data Studio</h1>
        <p className="mt-1 text-sm text-slate-400">
          Feed knowledge into your private, on-device index. Nothing leaves this machine during
          processing.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <IngestCard />
        <RawTextCard />
        <CrawlerCard />
      </div>

      <DocumentLibrary />
    </div>
  )
}
