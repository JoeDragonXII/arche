import assert from "node:assert/strict";
import type { Page } from "playwright";

export async function checkNebulaTiles(page: Page) {
  const result = await page.evaluate(async () => {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
    const base = "./long-ui/core/nebula/";
    // Keep this test's high-water mark out of the component mount checks.
    const { draw } = await import(base + "gpu.js?tile-check");
    const { EffectClock } = await import(base + "model.js");
    const model = new EffectClock("working", 60);
    let gl: WebGL2RenderingContext;

    function render(kind: string, width: number, height: number, scale = 1) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const dest = canvas.getContext("2d")!;
      dest.scale(scale, scale);
      let tile: number[] = [];
      const ctx = {
        drawImage(source: HTMLCanvasElement, ...rect: [number, number, number, number, number, number, number, number]) {
          gl = source.getContext("webgl2")!;
          const viewport = gl.getParameter(gl.VIEWPORT);
          tile = [source.width, source.height, ...viewport, ...rect.map(n => +n.toFixed(5))];
          dest.drawImage(source, ...rect);
        },
      };
      if (!draw({ ctx, width, height, scale }, model, kind) || !tile.length || gl!.getError())
        throw Error("WebGL tile failed: " + kind);
      return { tile, pixels: () => dest.getImageData(0, 0, canvas.width, canvas.height).data };
    }

    const fill = () => render("wave", 1280, 768);
    const tiles = [
      render("quantum", 100, 40).tile,
      render("orb", 112, 112).tile,
      render("quantum", 288, 76).tile,
      render("orb", 88, 88).tile,
      fill().tile,
      render("wave", 335, 54, 1.25).tile,
    ];

    // Compare the same viewport on the same backing size and clock. Only the
    // pixels outside the viewport differ before the second draw.
    const differences: string[] = [];
    const cases: [string, number, number, number][] = [
      ["wave", 335, 54, 1.25], ["quantum", 111, 55, 1.5], ["quantum", 197, 64, 1.75],
      ["quantum", 750, 106, 1.5], ["smoke", 200, 400, 1.5], ["orb", 112, 112, 1],
    ];
    for (const args of cases) {
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      const clean = render(...args).pixels();
      if (!clean.some(value => value)) throw Error("Empty tile: " + args);
      fill();
      const reused = render(...args).pixels();
      const index = clean.findIndex((value, i) => value !== reused[i]);
      if (index >= 0) {
        const width = Math.round(args[1] * args[3]);
        const pixel = Math.floor(index / 4);
        differences.push(`${args.join("/")} first changed pixel (${pixel % width}, ${Math.floor(pixel / width)})`);
      }
    }
    return { tiles, differences };
  });
  if (!result) {
    console.warn("SKIP WebGL tile checks: WebGL2 unavailable");
    return;
  }
  // Backing size, viewport, source crop (top-left origin), destination.
  assert.deepEqual(result.tiles, [
    [128, 64, 0, 0, 100, 40, 0, 24, 100, 40, 0, 0, 100, 40],
    [224, 224, 0, 0, 210, 210, 47.25, 61.25, 115.5, 115.5, 0, 0, 112, 112],
    [288, 224, 0, 0, 288, 76, 0, 148, 288, 76, 0, 0, 288, 76],
    [288, 224, 0, 0, 165, 165, 37.125, 96.125, 90.75, 90.75, 0, 0, 88, 88],
    [640, 384, 0, 0, 640, 384, 0, 0, 640, 384, 0, 0, 1280, 768],
    [640, 384, 0, 0, 419, 68, 0, 316, 419, 68, 0, 0, 335, 54],
  ]);
  assert.deepEqual(result.differences, [], "Stale pixels from the previous WebGL tile");
  console.log("PASS WebGL surface growth, crop, fractional scaling and reused edges");
}
