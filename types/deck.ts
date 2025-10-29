export type CardData = {
  name: string
  count: number
}

export type DeckAnalysis = {
  maxAppearance: CardData[]
  total: CardData[]
  deckNames: string[]
  totalDecks: number
  uniqueCards: number
}

