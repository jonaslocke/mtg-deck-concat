"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { RotateCcw } from "lucide-react"
import type { DeckAnalysis } from "@/types/deck"

type Props = {
  analysis: DeckAnalysis
  onReset: () => void
}

export default function DeckStats({ analysis, onReset }: Props) {
  return (
    <Card className="border-2">
      <CardContent className="py-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-6 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Total Decks:</span>
              <Badge variant="secondary" className="text-base font-semibold">
                {analysis.totalDecks}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Unique Cards:</span>
              <Badge variant="secondary" className="text-base font-semibold">
                {analysis.uniqueCards}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Decks:</span>
              <div className="flex flex-wrap gap-1">
                {analysis.deckNames.slice(0, 3).map((name, i) => (
                  <Badge key={i} variant="outline" className="text-xs">
                    {name.length > 20 ? name.substring(0, 20) + "..." : name}
                  </Badge>
                ))}
                {analysis.deckNames.length > 3 && (
                  <Badge variant="outline" className="text-xs">+{analysis.deckNames.length - 3} more</Badge>
                )}
              </div>
            </div>
          </div>
          <Button onClick={onReset} variant="outline" size="sm" className="gap-2 bg-transparent">
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

