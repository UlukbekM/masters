// import Image from "next/image";

// export default function Home() {
//     const START: [number, number] = [0, 0];
//     const GOAL: [number, number] = [9, 11];

//     const lava: [number, number][] = [
//     [2, 2], [2, 3],
//     [4, 5], [4, 6], [4, 7],
//     [5, 5], [5, 6], [5, 7],
//     [7, 8], [7, 9],
//     ];

//     const dirt: [number,number][] = []

//     for (let i = 0; i < 12; i++) {
//         dirt.push([4, i])
//         dirt.push([5, i])
        
//         // 10 total
//         dirt.push([i, 2])
//         dirt.push([i, 3])

//         dirt.push([i, 8])
//         dirt.push([i, 9])
//     }
//     return (
//         <div className="flex justify-center">
//             <div className="flex flex-col w-1/2 justify-center mt-4">
//                 <div className="text-3xl font-bold my-4">Lavaland</div>

//                 {/* <div className="flex"> */}
//                     {/* GRID */}
//                     <div className="grid grid-flow-row grid-rows-10 grid-cols-12 gap-px border *:flex *:justify-center *:items-center *:aspect-square">
//                         {Array.from({ length: 120 }, (_, i) => {
//                             const r = Math.floor(i / 12);
//                             const c = i % 12;

//                             const isStart = START[0] === r && START[1] === c;
//                             const isGoal = GOAL[0] === r && GOAL[1] === c;
//                             const isLava = lava.some(([lr, lc]) => lr === r && lc === c);
//                             const isDirt = dirt.some(([dr, dc]) => dr === r && dc === c);

//                             let bgClass = "bg-[#cdeac0]"; // Grass
//                             if (isLava) {
//                                 bgClass = "bg-[#b22222]"; // Lava
//                             } else if (isDirt) {
//                                 bgClass = "bg-[#dfc19c]"; // Dirt
//                             }

//                         return (
//                         <div key={i} className={bgClass}>
//                             {/* GRID COORDINATES */}
//                             {/* <span className="text-[10px] text-slate-800/60 font-mono">
//                             {r},{c}
//                             </span> */}

//                             {isStart && (
//                                 <div className="w-6 h-6 rounded-full border-3 border-black bg-white"/>
//                             )}

//                             {isGoal && (
//                             <span className="text-orange-500 text-5xl select-none">
//                                 ★
//                             </span>
//                             )}
//                         </div>
//                         );
//                     })}
//                     {/* </div> */}
                    
//                     {/* LEGEND */}
//                     {/* <div> */}

//                     {/* </div> */}
//                 </div>
                
//             </div>
//         </div>
//     );
// }