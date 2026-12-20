import { useLayoutEffect, useRef, useState, type PointerEvent } from "react"
import { Check, Eraser, Redo2, Trash2, Undo2 } from "lucide-react"

const palette = [
  "#1b103d", "#ffffff", "#ff4f92", "#ff9141", "#ffe34a",
  "#41ee91", "#35e7f2", "#4265fd", "#a669ff", "#905436",
]

// Each pair is a face on a 16px grid and a palette of light / mid / dark inks.
const designs = [
  {
    inks: ["#ffe25a", "#ffb136", "#ee6331"],
    pixels: [
      "...##......##...",
      "..#ll#....#ll#..",
      "..#lml####lml#..",
      "..#llllllllll#..",
      ".#lllllmllllll#.",
      ".#ll##llll##ll#.",
      ".#ll##llll##ll#.",
      ".#lm##llll##ml#.",
      ".#lmmll##llmml#.",
      ".#mlwwwwwwwwlm#.",
      "..#mmw####wmm#..",
      "...#dmmmmmmdd#..",
      "....########....",
    ],
  },
  {
    inks: ["#77fcff", "#28cef1", "#4a77fc"],
    pixels: [
      ".......##.......",
      "......#ll#......",
      ".......##.......",
      "...##########...",
      "..#llllllllll#..",
      ".#llmmmmmmmmml#.",
      "##m##########m##",
      "#dm#ww####ww#md#",
      "#dm#ll####ll#md#",
      "#dm##########md#",
      "##mml######lmm##",
      "..#mmllllllmm#..",
      "...#dddddddd#...",
      "....########....",
    ],
  },
  {
    inks: ["#ff94d8", "#fa499a", "#af37c2"],
    pixels: [
      "...##......##...",
      "..#ll######ll#..",
      "..#mllllllllm#..",
      ".#llwwllllwwll#.",
      ".#lwwwwllwwwwl#.",
      ".#lw##wllw##wl#.",
      ".#lw##wllw##wl#.",
      ".#lmwwllllwwml#.",
      ".#mlmm####mmlm#.",
      "..#mlw####wlm#..",
      "..#mmw#mm#wmm#..",
      "...#dmmmmmmd#...",
      "....########....",
    ],
  },
  {
    inks: ["#aaf874", "#3fe68b", "#22aa97"],
    pixels: [
      "...###....###...",
      "..#lll#..#lll#..",
      ".#llwll##llwll#.",
      ".#lw##wllw##wl#.",
      ".#ll##llll##ll#.",
      ".#lllmmllmmlll#.",
      "#mlmllllllllmlm#",
      "#mlm#llllll#mlm#",
      "#mlll######lllm#",
      ".#mlwwwwwwwwlm#.",
      "..#mwwwwwwwwm#..",
      "...#dmmmmmmd#...",
      "....########....",
    ],
  },
]

const paper = "#f4eaff"

function presetFace(index: number) {
  const { inks, pixels } = designs[index]
  const c = document.createElement("canvas")
  c.width = c.height = 32
  const ctx = c.getContext("2d")!
  const colours: Record<string, string> = {
    "#": palette[0], w: palette[1], l: inks[0], m: inks[1], d: inks[2],
  }
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, c.width, c.height)
  pixels.forEach((row, y) => Array.from(row).forEach((v, x) => {
    if (!colours[v]) return
    ctx.fillStyle = colours[v]
    ctx.fillRect(x * 2, 16 - pixels.length + y * 2, 2, 2)
  }))
  return c.toDataURL("image/png")
}

export const faces = designs.map((_, i) => presetFace(i))

export function FaceEditor({ value, pt, onSave }: {
  value: string
  pt: boolean
  onSave: (png: string) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ink, setInk] = useState(0)
  const [brush, setBrush] = useState(2)
  const [position, setPosition] = useState(0)
  const [steps, setSteps] = useState<ImageData[]>([])
  const currentStroke = useRef<{ x: number; y: number; id: number } | null>(null)

  useLayoutEffect(() => {
    const ctx = canvas.current!.getContext("2d", { willReadFrequently: true })!
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, 32, 32)
    if (!value) {
      setSteps([ctx.getImageData(0, 0, 32, 32)])
      return
    }
    const start = new Image()
    start.onload = () => {
      ctx.drawImage(start, 0, 0, 32, 32)
      setSteps([ctx.getImageData(0, 0, 32, 32)])
    }
    start.src = value
    return () => { start.onload = null }
  }, [value])

  function remember() {
    const ctx = canvas.current!.getContext("2d")!
    const updated = [...steps.slice(0, position + 1), ctx.getImageData(0, 0, 32, 32)].slice(-60)
    setSteps(updated)
    setPosition(updated.length - 1)
  }

  function restore(index: number) {
    canvas.current!.getContext("2d")!.putImageData(steps[index], 0, 0)
    setPosition(index)
  }

  function paint(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget
    const old = currentStroke.current
    if (old?.id !== e.pointerId) return
    const ctx = c.getContext("2d")!
    const bounds = c.getBoundingClientRect()
    const x = Math.floor((e.clientX - bounds.left) * c.width / bounds.width)
    const y = Math.floor((e.clientY - bounds.top) * c.height / bounds.height)
    const dx = x - old.x
    const dy = y - old.y
    const length = Math.max(1, Math.abs(dx), Math.abs(dy))
    for (let i = 0; i <= length; i++) {
      const startX = Math.round(old.x + dx * i / length) - Math.floor(brush / 2)
      const startY = Math.round(old.y + dy * i / length) - Math.floor(brush / 2)
      ctx.fillStyle = ink < 0 ? paper : palette[ink]
      ctx.fillRect(startX, startY, brush, brush)
    }
    currentStroke.current = { id: e.pointerId, x, y }
  }

  function begin(e: PointerEvent<HTMLCanvasElement>) {
    if (currentStroke.current || e.button !== 0 || !steps.length) return
    const c = e.currentTarget
    const box = c.getBoundingClientRect()
    currentStroke.current = {
      id: e.pointerId,
      x: Math.floor((e.clientX - box.left) * c.width / box.width),
      y: Math.floor((e.clientY - box.top) * c.height / box.height),
    }
    c.setPointerCapture(e.pointerId)
    paint(e)
  }

  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (currentStroke.current?.id !== e.pointerId) return
    currentStroke.current = null
    remember()
  }

  const colours = pt
    ? ["Preto", "Branco", "Rosa", "Laranja", "Amarelo", "Verde", "Turquesa", "Azul", "Roxo", "Castanho"]
    : ["Black", "White", "Pink", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Brown"]
  const empty = !steps[position]?.data.some((v,i) => i % 4 === 0 && v !== 244)
  return (
    <div className="ph-editor">
      <div className="ph-paint">
        <div className="ph-brushes">
          {[1, 2, 4].map(size =>
            <button type="button" key={size} aria-label={(pt ? "Pincel " : "Brush ") + size}
                    aria-pressed={brush === size} onClick={() => setBrush(size)}>
              <span style={{ width: size * 5, height: size * 5 }} />
            </button>
          )}
          <button type="button" aria-label={pt ? "Borracha" : "Eraser"} aria-pressed={ink < 0}
                  onClick={() => setInk(ink < 0 ? 0 : -1)}><Eraser size={20} /></button>
        </div>
        <div className="ph-paper">
          <canvas width="32" height="32" ref={canvas} aria-label={pt ? "Desenha o teu avatar" : "Draw your avatar"}
                  onPointerDown={begin} onPointerMove={paint} onPointerUp={end}
                  onPointerCancel={end} onLostPointerCapture={end} />
        </div>
        <div className="ph-brushes">
          <button type="button" aria-label={pt ? "Anular" : "Undo"} disabled={!position}
                  onClick={() => restore(position - 1)}><Undo2 size={20} /></button>
          <button type="button" aria-label={pt ? "Refazer" : "Redo"} disabled={position >= steps.length - 1}
                  onClick={() => restore(position + 1)}><Redo2 size={20} /></button>
          <button type="button" aria-label={pt ? "Limpar" : "Clear"} disabled={empty}
                  onClick={() => {
                    const ctx = canvas.current!.getContext("2d")!
                    ctx.fillStyle = paper
                    ctx.fillRect(0, 0, 32, 32)
                    remember()
                  }}><Trash2 size={20} /></button>
        </div>
      </div>
      <div className="ph-palette">
        {palette.map((colour, i) =>
          <button key={colour} type="button" aria-label={colours[i]} aria-pressed={i === ink}
                  style={{ backgroundColor: colour }} onClick={() => setInk(i)}>
            {i === ink && <Check size={18} strokeWidth={4} color={[0, 7, 8, 9].includes(i) ? "#fff" : "#1b103d"} />}
          </button>
        )}
      </div>
      <button type="button" className="ph-main" disabled={empty} onClick={() => onSave(canvas.current!.toDataURL("image/png"))}>
        <Check />{pt ? "Guardar avatar" : "Save avatar"}
      </button>
    </div>
  )
}
