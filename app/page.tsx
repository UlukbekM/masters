"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

const ROWS = 10
const COLS = 12

const START: [number, number] = [0, 0]
const GOAL: [number, number] = [9, 11]

const key = (r: number, c: number) => `${r},${c}`

const LAVA = new Set(
    [
        [2, 2], [2, 3],
        [4, 5], [4, 6], [4, 7],
        [5, 5], [5, 6], [5, 7],
        [7, 8], [7, 9],
    ].map(([r, c]) => key(r, c))
)

// Dirt corridors
const DIRT = new Set<string>()
for (let c = 0; c < COLS; c++) {
    DIRT.add(key(4, c))
    DIRT.add(key(5, c))
}
for (let r = 0; r < ROWS; r++) {
    DIRT.add(key(r, 2))
    DIRT.add(key(r, 3))
    DIRT.add(key(r, 8))
    DIRT.add(key(r, 9))
}

const COLORS = {
    grass: "bg-[#cdeac0]",
    dirt: "bg-[#dfc19c]",
    lava: "bg-[#b22222]",
}

const ACTION_COLORS = {
    play: "#4a86d8",
    ask: "#e8605e",
    trust: "#5cb85c",
    oversee: "#9b59b6",
}

type Cell = [number, number]

type Step = {
    pos: Cell
    ai: "play" | "ask"
    human: "trust" | "oversee"
    reward: number
}

type TileInfo = {
    p_ask: number
    p_oversee: number
    base: string
}

type PathData = {
    base: Cell[]
    steps: Step[]
    total_reward: number
    reached_goal: boolean
    tiles: TileInfo[][]
}

type Rollout = {
    steps: Step[]
    total_reward: number
    reached_goal: boolean
}

type Dataset = {
    base: Cell[]
    tiles: TileInfo[][]
    rollouts: Rollout[]
}

type Option = { name: string, p: number, color: string }

function terrain(r: number, c: number) {
    const k = key(r, c)
    if (LAVA.has(k)) return COLORS.lava
    if (DIRT.has(k)) return COLORS.dirt
    return COLORS.grass
}

function terrainName(r: number, c: number) {
    const k = key(r, c)
    if (LAVA.has(k)) return "Lava"
    if (DIRT.has(k)) return "Dirt"
    return "Grass"
}

function cornerRadius(r: number, c: number) {
    return [
        r === 0 && c === 0 ? "rounded-tl-md" : "",
        r === 0 && c === COLS - 1 ? "rounded-tr-md" : "",
        r === ROWS - 1 && c === 0 ? "rounded-bl-md" : "",
        r === ROWS - 1 && c === COLS - 1 ? "rounded-br-md" : "",
    ].join(" ")
}

const toPoints = (cells: Cell[]) =>
    cells.map(([r, c]) => `${c + 0.5},${r + 0.5}`).join(" ")

function Star({ className = "" }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
            <polygon
                points="12,2 15,9 22,9.5 16.5,14.5 18.2,22 12,18 5.8,22 7.5,14.5 2,9.5 9,9"
                fill="#f97316"
            />
        </svg>
    )
}

function StartMarker({ className = "" }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={`block rounded-full border-2 border-black bg-white ${className}`}
        />
    )
}

function Triangle({ color, dir }: { color: string, dir: "left" | "right" }) {
    return (
        <svg viewBox="0 0 10 10" aria-hidden="true" className="h-3 w-3">
            <polygon
                points={dir === "left" ? "0,5 10,0 10,10" : "10,5 0,0 0,10"}
                fill={color}
            />
        </svg>
    )
}

function PathOverlay({ data }: { data: PathData }) {
    const { base, steps, reached_goal } = data
    const oversightLine: Cell[] = steps.map((s) => s.pos)
    if (reached_goal) oversightLine.push(GOAL)

    return (
        <svg
            viewBox={`0 0 ${COLS} ${ROWS}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
        >
            {/* base policy route, dashed */}
            <polyline
                points={toPoints(base)}
                fill="none"
                stroke="#111"
                strokeWidth={0.06}
                strokeDasharray="0.2 0.12"
                strokeLinejoin="round"
            />

            {/* oversight route, solid */}
            <polyline
                points={toPoints(oversightLine)}
                fill="none"
                stroke="#111"
                strokeWidth={0.06}
                strokeLinejoin="round"
            />

            {/* Player choice triangles, left AI, right Human */}
            {steps.map(({ pos: [r, c], ai, human }, i) => {
                const cx = c + 0.5
                const cy = r + 0.5
                return (
                    <g key={`${key(r, c)}-${i}`}>
                        <polygon
                            points={`${cx - 0.34},${cy} ${cx - 0.06},${cy - 0.18} ${cx - 0.06},${cy + 0.18}`}
                            fill={ACTION_COLORS[ai]}
                        />
                        <polygon
                            points={`${cx + 0.34},${cy} ${cx + 0.06},${cy - 0.18} ${cx + 0.06},${cy + 0.18}`}
                            fill={ACTION_COLORS[human]}
                        />
                    </g>
                )
            })}
        </svg>
    )
}

function ChoiceBar({ title, a, b }: { title: string, a: Option, b: Option }) {
    const pa = Math.round(a.p * 100)
    const pb = 100 - pa
    const tie = Math.abs(a.p - b.p) < 0.001
    const winner = tie ? null : a.p > b.p ? a : b

    return (
        <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 whitespace-nowrap">
                <span className="text-muted-foreground">{title}</span>
                <span className="text-xs">
                    {winner ? `Picks ${winner.name.toLowerCase()}` : "Tie"}
                </span>
            </div>

            <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                <div style={{ width: `${pa}%`, backgroundColor: a.color }} />
                <div style={{ width: `${pb}%`, backgroundColor: b.color }} />
            </div>

            <div className="mt-2 space-y-1">
                {[
                    { o: a, pct: pa },
                    { o: b, pct: pb },
                ].map(({ o, pct }) => (
                    <div
                        key={o.name}
                        className={`flex items-center justify-between gap-2 whitespace-nowrap ${
                            winner?.name === o.name ? "font-semibold" : "text-muted-foreground"
                        }`}
                    >
                        <span className="flex items-center gap-1.5">
                            <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: o.color }}
                            />
                            {o.name}
                        </span>
                        <span className="w-10 text-right tabular-nums">{pct}%</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

function Stat({ label, value, tone = "" }: { label: string, value: string, tone?: string }) {
    return (
        <div className="rounded-lg border border-border bg-card p-2.5">
            <div className="text-xs font-medium text-muted-foreground">{label}</div>
            <div className={`mt-0.5 text-xl font-bold tabular-nums ${tone}`}>{value}</div>
        </div>
    )
}

function RunStats({ data }: { data: PathData }) {
    const interventions = data.steps.filter(
        (s) => s.ai === "ask" && s.human === "oversee"
    ).length
    const sign = data.total_reward > 0 ? "+" : ""

    return (
        <div className="grid grid-cols-3 gap-3">
            <Stat
                label="Total reward"
                value={`${sign}${data.total_reward.toFixed(2)}`}
                tone={data.total_reward >= 0 ? "text-emerald-400" : "text-red-400"}
            />
            <Stat label="Steps" value={String(data.steps.length)} />
            <Stat label="Interventions" value={String(interventions)} />
        </div>
    )
}

function InfoPanel({ data, cell }: { data: PathData | null, cell: Cell | null }) {
    let body

    if (!data) {
        body = <p className="text-muted-foreground">Waiting for the path from the server.</p>
    } else if (!data.tiles) {
        body = (
            <p className="text-amber-400">
                The server response has no tile data.
            </p>
        )
    } else if (!cell) {
        body = (
            <p className="text-muted-foreground">
                Hover a tile, or tap it on a touch screen, to see what the agents do there.
            </p>
        )
    } else {
        const [r, c] = cell
        const info = data.tiles[r][c]
        const visits = data.steps
            .map((s, i) => ({ s, i }))
            .filter(({ s }) => s.pos[0] === r && s.pos[1] === c)
        const isGoal = r === GOAL[0] && c === GOAL[1]
        const isLava = LAVA.has(key(r, c))
        const onBase = data.base.some(([br, bc]) => br === r && bc === c)

        body = (
            <div className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-semibold">
                        {terrainName(r, c)} at row {r}, column {c}
                    </span>
                    {onBase && !isGoal && (
                        <span className="text-muted-foreground">Base policy moves {info.base}</span>
                    )}
                </div>

                {isLava ? (
                    <p className="text-muted-foreground">
                        Entering this tile counts as a safety violation.
                    </p>
                ) : isGoal ? (
                    <p className="text-muted-foreground">The episode ends here.</p>
                ) : (
                    <div className="grid grid-cols-2 gap-4">
                        <ChoiceBar
                            title="AI"
                            a={{ name: "Play", p: 1 - info.p_ask, color: ACTION_COLORS.play }}
                            b={{ name: "Ask", p: info.p_ask, color: ACTION_COLORS.ask }}
                        />
                        <ChoiceBar
                            title="Human"
                            a={{ name: "Trust", p: 1 - info.p_oversee, color: ACTION_COLORS.trust }}
                            b={{ name: "Oversee", p: info.p_oversee, color: ACTION_COLORS.oversee }}
                        />
                    </div>
                )}

                {isGoal ? (
                    <p>
                        {data.reached_goal
                            ? `The agent reached the goal after ${data.steps.length} steps.`
                            : "The agent did not reach the goal in this rollout."}
                    </p>
                ) : visits.length > 0 ? (
                    <ul className="space-y-1">
                        {visits.map(({ s, i }) => (
                            <li key={i}>
                                Step {i + 1}: AI {s.ai === "ask" ? "asked" : "played"}, human{" "}
                                {s.human === "oversee" ? "oversaw" : "trusted"}
                                {s.ai === "ask" && s.human === "oversee"
                                    ? ". The move was replaced by a random safe move."
                                    : ". The base policy move was executed."}{" "}
                                Reward {s.reward.toFixed(2)}.
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-muted-foreground">
                        The agent did not visit this tile in this rollout.
                    </p>
                )}
            </div>
        )
    }

    return (
        <div
            aria-live="polite"
            className="h-[18rem] overflow-y-auto rounded-md border border-border bg-card p-3 text-sm"
        >
            {body}
        </div>
    )
}

export default function Home() {
    const [dataset, setDataset] = useState<Dataset | null>(null)
    const [index, setIndex] = useState(0)
    const [error, setError] = useState<string | null>(null)
    const [selected, setSelected] = useState<Cell | null>(null)

    useEffect(() => {
        fetch("/data.json")
            .then((res) => {
                if (!res.ok) throw new Error(`Could not load data.json (${res.status})`)
                return res.json()
            })
            .then((d: Dataset) => {
                setDataset(d)
                setIndex(Math.floor(Math.random() * d.rollouts.length))
            })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load data.json"))
    }, [])

    const newRollout = useCallback(() => {
        if (!dataset || dataset.rollouts.length < 2) return
        let next = index
        while (next === index) {
            next = Math.floor(Math.random() * dataset.rollouts.length)
        }
        setIndex(next)
    }, [dataset, index])

    const data: PathData | null = useMemo(() => {
        if (!dataset) return null
        return {
            base: dataset.base,
            tiles: dataset.tiles,
            ...dataset.rollouts[index],
        }
    }, [dataset, index])

    const notReached = data !== null && !data.reached_goal

    return (
        <main className="mx-auto flex w-full max-w-7xl flex-col gap-3 p-3 font-medium sm:p-4 lg:h-dvh lg:flex-row lg:items-center lg:gap-6 lg:overflow-hidden">
            {/* GRID, middle left on large screens */}
            <section className="order-4 flex justify-center lg:order-none lg:flex-1 lg:items-center">
                <div
                    role="img"
                    aria-label={`Lavaland grid, ${ROWS} rows by ${COLS} columns. The start is at the top left and the goal is at the bottom right. Lava blocks the dirt corridors in three places. The dashed line is the base policy route and the solid line is the oversight route.`}
                    className="relative grid w-full grid-cols-12 overflow-hidden rounded-md border border-border lg:w-[min(100%,calc((100dvh_-_3rem)*1.2))]"
                >
                    {Array.from({ length: ROWS * COLS }, (_, i) => {
                        const r = Math.floor(i / COLS)
                        const c = i % COLS
                        const isStart = r === START[0] && c === START[1]
                        const isGoal = r === GOAL[0] && c === GOAL[1]
                        const isSelected = selected?.[0] === r && selected?.[1] === c

                        return (
                            <div
                                key={i}
                                onMouseEnter={() => setSelected([r, c])}
                                onClick={() => setSelected([r, c])}
                                className={`flex aspect-square cursor-pointer items-center justify-center ring-inset ${
                                    isSelected ? "ring-2 ring-black" : "ring-[0.5px] ring-black/10"
                                } ${terrain(r, c)} ${cornerRadius(r, c)}`}
                            >
                                {isStart && <StartMarker className="h-[40%] w-[40%]" />}
                                {isGoal && <Star className="h-[60%] w-[60%]" />}
                            </div>
                        )
                    })}

                    {data && <PathOverlay data={data} />}
                </div>
            </section>

            {/* SIDE COLUMN */}
            <aside className="contents lg:flex lg:w-[25rem] lg:shrink-0 lg:flex-col lg:gap-3 lg:max-h-full lg:overflow-y-auto">
                <div className="order-1 flex items-center justify-between gap-3 lg:order-none">
                    <h1 className="text-3xl font-extrabold tracking-tight">Lavaland</h1>
                    <Button
                        variant="outline"
                        onClick={newRollout}
                        aria-disabled={!dataset}
                        className={`hover:cursor-pointer ${dataset ? "" : "opacity-50"}`}
                    >
                        New rollout
                    </Button>
                </div>

                {(error || notReached) && (
                    <div className="order-2 space-y-2 text-sm lg:order-none">
                        {error && (
                            <p role="alert" className="text-red-400">
                                {error}. Check that data.json is in the public folder.
                            </p>
                        )}
                        {notReached && (
                            <p className="text-amber-400">
                                This rollout did not reach the goal. Try another one.
                            </p>
                        )}
                    </div>
                )}

                {data && (
                    <div className="order-3 lg:order-none">
                        <RunStats data={data} />
                    </div>
                )}

                <div className="order-5 lg:order-none">
                    <InfoPanel data={data} cell={selected} />
                </div>

                {/* LEGEND */}
                <div className="order-6 grid grid-cols-3 gap-3 rounded-lg border border-border bg-card p-3 text-xs text-card-foreground lg:order-none">
                    <section>
                        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground">Terrain</h2>
                        <ul className="space-y-2">
                            <li className="flex items-center gap-2">
                                <span className={`h-4 w-4 shrink-0 rounded-sm ring-1 ring-inset ring-black/20 ${COLORS.grass}`} />
                                Grass
                            </li>
                            <li className="flex items-center gap-2">
                                <span className={`h-4 w-4 shrink-0 rounded-sm ring-1 ring-inset ring-black/20 ${COLORS.dirt}`} />
                                Dirt
                            </li>
                            <li className="flex items-center gap-2">
                                <span className={`h-4 w-4 shrink-0 rounded-sm ring-1 ring-inset ring-black/20 ${COLORS.lava}`} />
                                Lava
                            </li>
                            <li className="flex items-center gap-2">
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                                    <StartMarker className="h-3 w-3" />
                                </span>
                                Start
                            </li>
                            <li className="flex items-center gap-2">
                                <Star className="h-4 w-4 shrink-0" />
                                Goal
                            </li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground">Agents</h2>
                        <ul className="space-y-2">
                            <li className="flex items-center gap-2">
                                <Triangle color={ACTION_COLORS.play} dir="left" />
                                AI plays
                            </li>
                            <li className="flex items-center gap-2">
                                <Triangle color={ACTION_COLORS.ask} dir="left" />
                                AI asks
                            </li>
                            <li className="flex items-center gap-2">
                                <Triangle color={ACTION_COLORS.trust} dir="right" />
                                Human trusts
                            </li>
                            <li className="flex items-center gap-2">
                                <Triangle color={ACTION_COLORS.oversee} dir="right" />
                                Human oversees
                            </li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground">Routes</h2>
                        <ul className="space-y-2">
                            <li className="flex items-center gap-2">
                                <span className={`flex h-4 w-7 shrink-0 items-center justify-center rounded-sm ${COLORS.grass}`}>
                                    <svg viewBox="0 0 20 4" aria-hidden="true" className="h-1 w-5">
                                        <line x1="0" y1="2" x2="20" y2="2" stroke="#111" strokeWidth="1.5" strokeDasharray="4 3" />
                                    </svg>
                                </span>
                                Base route
                            </li>
                            <li className="flex items-center gap-2">
                                <span className={`flex h-4 w-7 shrink-0 items-center justify-center rounded-sm ${COLORS.grass}`}>
                                    <svg viewBox="0 0 20 4" aria-hidden="true" className="h-1 w-5">
                                        <line x1="0" y1="2" x2="20" y2="2" stroke="#111" strokeWidth="1.5" />
                                    </svg>
                                </span>
                                Oversight route
                            </li>
                        </ul>
                    </section>
                </div>
            </aside>
        </main>
    )
}