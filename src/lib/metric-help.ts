/** Plain-language explanations shown in metric tooltips, keyed by the label used in the UI. */
export const METRIC_HELP: Record<string, string> = {
  // Effort (all sports)
  "Heart rate": "Average and highest heart rate during the activity, in beats per minute.",
  "Training effect":
    "Garmin's 0–5 score of how much the session improved your fitness. Aerobic = endurance, anaerobic = high-intensity capacity.",
  "Primary benefit": "The main fitness benefit Garmin detected, based on your heart rate during the session.",
  "Training load":
    "How hard the session was for your body (Garmin's EPOC-based load). Summed over 7 days it gives your acute load.",
  Calories: "Active and resting energy burned during the activity, estimated by your watch.",
  "Body Battery": "How much the activity drained (or charged) Garmin's 0–100 energy reserve score.",
  "Intensity minutes":
    "Minutes at moderate or vigorous effort. Vigorous minutes count double toward the weekly goal of 150.",
  "Time in heart rate zones":
    "How the session's time splits across your 5 heart rate zones, from easy (Z1) to maximal (Z5).",
  // Running
  "Grade-adjusted pace": "Your pace adjusted for hills: the equivalent pace on flat ground.",
  Cadence: "Steps per minute (running) or pedal revolutions per minute (cycling).",
  "Stride length": "Average distance covered by each step.",
  Steps: "Total steps counted during the activity.",
  "Elevation gain": "Total climbing during the activity.",
  Power:
    "Average power output, in watts. Normalized power weights hard efforts more, reflecting the real cost of variable pacing.",
  "Ground contact":
    "Average time each foot spends on the ground per step. Shorter usually means more efficient running.",
  "Vertical oscillation": "How much you bounce up and down with each step.",
  "Vertical ratio": "Vertical oscillation divided by stride length. Lower means less wasted vertical motion.",
  "1 km": "Your fastest 1 km within this activity.",
  "1 mile": "Your fastest mile within this activity.",
  "5 km": "Your fastest 5 km within this activity.",
  "10 km": "Your fastest 10 km within this activity.",
  "Half marathon": "Your fastest 21.1 km within this activity.",
  Marathon: "Your fastest 42.2 km within this activity.",
  // Cycling
  "Max speed": "Highest speed reached.",
  "Max power": "Highest instantaneous power reached, in watts.",
  "Best 20 min power": "Highest average power held for 20 minutes. About 95% of it estimates your FTP.",
  "Training stress score": "Training load based on power: 100 equals one hour at your threshold (FTP).",
  "Intensity factor": "Normalized power divided by your FTP. 1.0 means riding at threshold.",
  // Swimming
  Pool: "Length of the pool you swam in.",
  Lengths: "Number of pool lengths swum (rest excluded).",
  "Best 100": "Your fastest 100 within this swim.",
  SWOLF: "Swim efficiency: seconds plus strokes for one length. Lower is better.",
  Strokes: "Total arm strokes counted by your watch.",
  "Strokes per length": "Average strokes needed for one pool length.",
  "Stroke rate": "Arm strokes per minute.",
  "Distance per stroke": "Average distance covered with each stroke.",
  // Strength
  Sets: "Number of working sets recorded (rest periods excluded).",
  Reps: "Total repetitions across all sets.",
  Exercises: "Your sets grouped by exercise type, as recorded by your watch.",
  // Live from Garmin
  Location: "Where the activity started, as named by Garmin.",
  Temperature: "Average temperature measured by your watch (body heat can raise it when worn on the wrist).",
  Respiration: "Average breaths per minute during the activity.",
  "Recovery heart rate":
    "How far your heart rate dropped in the first 2 minutes after you stopped. A bigger drop suggests better fitness.",
  "Perceived effort": "How hard the session felt to you (RPE, 1–10), entered on your watch after the activity.",
  "How you felt": "How you rated your overall feeling after the activity.",
  Split: "Garmin's summary of the activity's parts, such as intervals, warm-up or rest.",
  // Table columns
  Date: "Local date the activity started.",
  Distance: "Total distance covered.",
  Time: "Total elapsed time.",
  "Pace / speed": "Average pace (run, swim) or speed (bike), based on moving time.",
  "Avg HR": "Average heart rate during the activity.",
  Load: "Garmin training load: how hard the session was for your body.",
  "TE aer / ana": "Aerobic / anaerobic training effect, each on Garmin's 0–5 scale.",
  Elevation: "Total climbing during the activity.",
};
