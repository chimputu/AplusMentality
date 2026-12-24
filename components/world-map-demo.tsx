"use client";
import WorldMap from "@/components/ui/world-map";
import { motion } from "motion/react";

export default function WorldMapDemo() {
  return (
    <section className="py-8 sm:py-10 bg-background w-full overflow-x-hidden">
      <div className="max-w-wide mx-auto text-center px-4 mb-4 sm:mb-6">
        <p className="font-bold text-lg md:text-2xl text-foreground">
          Connecting Educators{" "}
          <span className="text-primary">
            {"Globally".split("").map((word, idx) => (
              <motion.span
                key={idx}
                className="inline-block"
                initial={{ x: -10, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.5, delay: idx * 0.04 }}
              >
                {word}
              </motion.span>
            ))}
          </span>
        </p>
        <p className="text-sm md:text-base text-muted-foreground max-w-prose mx-auto py-2">
          A+ Mentality bridges the gap between local expertise and global
          opportunity. Empowering educators to reach out to the world.
        </p>
      </div>
      <div className="w-full px-0 overflow-hidden">
        <WorldMap
          dots={[
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: 51.5074, lng: -0.1278 }, // London (Europe)
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: 40.7128, lng: -74.0060 }, // New York (North America)
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: 39.9042, lng: 116.4074 }, // Beijing (Asia)
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: -23.5505, lng: -46.6333 }, // São Paulo (South America)
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: -33.8688, lng: 151.2093 }, // Sydney (Oceania)
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: -77.8419, lng: 166.6863 }, // Antarctica
            },
            {
              start: { lat: -15.3875, lng: 28.3228 }, // Lusaka, Zambia
              end: { lat: 30.0444, lng: 31.2357 }, // Cairo (Africa)
            },
          ]}
        />
      </div>
    </section>
  );
}
