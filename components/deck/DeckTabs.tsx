"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Layers, TrendingUp } from "lucide-react";
import type { DeckAnalysis } from "@/types/deck";
import { fetchScryfallImages } from "@/lib/scryfall";
import CardTile from "@/components/deck/CardTile";

type Props = {
  analysis: DeckAnalysis;
};

export default function DeckTabs({ analysis }: Props) {
  const [images, setImages] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(false);

  const allNames = useMemo(() => {
    const set = new Set<string>();
    analysis.maxAppearance.forEach((c) => set.add(c.name));
    analysis.total.forEach((c) => set.add(c.name));
    return Array.from(set);
  }, [analysis]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const map = await fetchScryfallImages(allNames, {
          prefer: "normal",
          concurrency: 6,
        });
        if (!cancelled) setImages(map);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allNames]);

  // CardTile extracted to components/deck/CardTile
  return (
    <Tabs defaultValue="max" className="w-full">
      <TabsList className="grid w-full max-w-md mx-auto grid-cols-2">
        <TabsTrigger value="max" className="gap-2 cursor-pointer">
          <TrendingUp className="h-4 w-4" />
          Max Appearance
        </TabsTrigger>
        <TabsTrigger value="total" className="gap-2 cursor-pointer">
          <Layers className="h-4 w-4" />
          Total Count
        </TabsTrigger>
      </TabsList>

      <TabsContent value="max" className="mt-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Maximum Appearance</CardTitle>
            <CardDescription>
              Highest count of each card across all decks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {analysis.maxAppearance.map((card, i) => (
                <CardTile key={`${card.name}-${i}`} name={card.name} count={card.count} url={images[card.name]} loading={loading} />
              ))}
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="total" className="mt-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Total Count</CardTitle>
            <CardDescription>Sum of each card across all decks</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {analysis.total.map((card, i) => (
                <CardTile key={`${card.name}-${i}`} name={card.name} count={card.count} url={images[card.name]} loading={loading} />
              ))}
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
