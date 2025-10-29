"use client"

import { useState } from "react"
import DeckUpload from "@/components/deck/DeckUpload"
import DeckStats from "@/components/deck/DeckStats"
import DeckTabs from "@/components/deck/DeckTabs"
import type { DeckAnalysis } from "@/types/deck"

export default function DeckAnalyzer() {
  const [analysis, setAnalysis] = useState<DeckAnalysis | null>(null)

  const handleAnalyze = (result: DeckAnalysis) => {
    setAnalysis(result)
  }

  const handleReset = () => {
    window.location.reload()
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-background via-background to-muted/20">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold tracking-tight mb-2 text-balance">MTG Deck Analyzer</h1>
          <p className="text-muted-foreground text-lg">
            Upload your deck files to analyze card distribution across multiple decks
          </p>
        </div>

        {!analysis && <DeckUpload onAnalyze={(a) => handleAnalyze(a)} />}

        {analysis && (
          <div className="space-y-6">
            <DeckStats analysis={analysis} onReset={handleReset} />
            <DeckTabs analysis={analysis} />
          </div>
        )}
      </div>
    </div>
  )
}
