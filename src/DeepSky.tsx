import { Suspense } from "react";
import { Lens } from "./Lens";
import { Nebula } from "./Nebula";
import { CompactStar } from "./CompactStar";
import { Asteroids, Comet } from "./SmallBodies";
import type { Sim } from "./sim";

export { Belt } from "./SmallBodies";

export function DeepSky({ id, sim }: { id: string; sim: Sim }) {
  return (
    <Suspense fallback={null}>
      <group key={id} scale={2.6}>
        {id === "blackhole" && <Lens sim={sim} />}
        {(id === "neutron" || id === "pulsar") && (
          <CompactStar sim={sim} pulsar={id === "pulsar"} />
        )}
        {(id === "crab" || id === "orion") && (
          <Nebula sim={sim} orion={id === "orion"} />
        )}
        {id === "belt" && <Asteroids sim={sim} />}
        {id === "comet" && <Comet sim={sim} />}
      </group>
    </Suspense>
  );
}
