"use client"

import { useMemo, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, FileText } from "lucide-react"
import type { DeckAnalysis } from "@/types/deck"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"

type Props = {
  onAnalyze: (analysis: DeckAnalysis) => void
}

const schema = z.object({
  url: z
    .string()
    .trim()
    .regex(/^(?:https?:\/\/)?www\.mtggoldfish\.com\/archetype\/.+/i, {
      message: "Only URLs starting with www.mtggoldfish.com/archetype/ are allowed",
    }),
  limit: z
    .coerce.number()
    .int()
    .min(10)
    .max(50)
    .refine((v) => v % 10 === 0, { message: "Limit must be 10, 20, 30, 40, or 50" }),
})

type FormValues = z.infer<typeof schema>

export default function DeckUpload({ onAnalyze }: Props) {
  const [fileCount, setFileCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const limits = useMemo(() => [10, 20, 30, 40, 50], [])

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { url: "", limit: 20 },
    mode: "onChange",
  })

  const buildAnalysis = (deckNames: string[], texts: string[]): DeckAnalysis => {
    const allCards = new Map<string, number[]>()

    texts.forEach((text) => {
      const lines = text.split("\n")
      lines.forEach((line) => {
        const match = line.trim().match(/^(\d+)\s+(.+)$/)
        if (match) {
          const count = Number.parseInt(match[1])
          const cardName = match[2].trim()
          if (!allCards.has(cardName)) allCards.set(cardName, [])
          allCards.get(cardName)!.push(count)
        }
      })
    })

    const maxAppearance: DeckAnalysis["maxAppearance"] = []
    const total: DeckAnalysis["total"] = []
    allCards.forEach((counts, name) => {
      const max = Math.max(...counts)
      const sum = counts.reduce((a, b) => a + b, 0)
      maxAppearance.push({ name, count: max })
      total.push({ name, count: sum })
    })
    maxAppearance.sort((a, b) => a.name.localeCompare(b.name))
    total.sort((a, b) => a.name.localeCompare(b.name))

    return {
      maxAppearance,
      total,
      deckNames,
      totalDecks: texts.length,
      uniqueCards: allCards.size,
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setFileCount(files.length)

    const names: string[] = []
    const texts: string[] = []
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      names.push(file.name.replace(".txt", ""))
      texts.push(await file.text())
    }

    const analysis = buildAnalysis(names, texts)
    onAnalyze(analysis)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      setLoading(true)
      setError(null)
      const res = await fetch("/api/fetch-decks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: values.url, limit: values.limit }),
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Request failed: ${res.status}`)
      }
      const deckNames: string[] = (data.decks || []).map((d: any) => (d.player ? `${d.player}` : d.filename?.replace(/\.txt$/, "") || String(d.id)))
      const texts: string[] = (data.decks || []).map((d: any) => String(d.content || ""))
      const analysis = buildAnalysis(deckNames, texts)
      onAnalyze(analysis)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error"
      setError(msg)
    } finally {
      setLoading(false)
    }
  })

  return (
    <Card className="mb-8 border-2 transition-colors">
      <CardContent className="pt-6">
        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 mb-4">
            <TabsTrigger value="upload" className="cursor-pointer">Upload Files</TabsTrigger>
            <TabsTrigger value="scrape" className="cursor-pointer">Scrape from MTGGoldfish</TabsTrigger>
          </TabsList>

          <TabsContent value="upload">
            <div className="flex flex-col items-center justify-center gap-4">
              <div className="rounded-full bg-primary/10 p-4">
                <Upload className="h-8 w-8 text-primary" />
              </div>
              <div className="text-center">
                <label htmlFor="file-upload" className="cursor-pointer">
                  <Button asChild>
                    <span>
                      <FileText className="mr-2 h-4 w-4" />
                      Choose Deck Files
                    </span>
                  </Button>
                  <input
                    id="file-upload"
                    type="file"
                    multiple
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
                {fileCount > 0 && (
                  <p className="text-sm text-muted-foreground mt-2">
                    {fileCount} {fileCount === 1 ? "file" : "files"} selected
                  </p>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="scrape">
            <form onSubmit={onSubmit} className="mx-auto max-w-xl w-full flex flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 flex flex-col gap-1">
                  <label htmlFor="mtg-url" className="text-sm font-medium">Archetype URL</label>
                  <input
                    id="mtg-url"
                    type="text"
                    placeholder="www.mtggoldfish.com/archetype/..."
                    {...form.register("url")}
                    className="w-full rounded-md border px-3 py-2 bg-background"
                  />
                  {form.formState.errors.url && (
                    <p className="text-sm text-red-600">{form.formState.errors.url.message as string}</p>
                  )}
                </div>
                <div className="w-40 flex flex-col gap-1">
                  <label htmlFor="limit" className="text-sm font-medium">Limit</label>
                  <select id="limit" {...form.register("limit")}
                    className="rounded-md border px-3 py-2 bg-background">
                    {limits.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                  {form.formState.errors.limit && (
                    <p className="text-sm text-red-600">{form.formState.errors.limit.message as string}</p>
                  )}
                </div>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div>
                <Button type="submit" disabled={loading}>
                  {loading ? "Fetching..." : "Fetch Decks"}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
