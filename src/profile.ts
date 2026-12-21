// Candidate profile for cover letter generation.
// On GitHub Actions, the full profile (with contacts) is loaded from the CANDIDATE_PROFILE secret
// so personal contact details are never stored in a public repository.
const FALLBACK_PROFILE = `
Name: Anton Solodkyi
Title: Game Developer | Slot Mechanics & OOP
Location: Warsaw, Poland (open to remote and relocation, e.g. Malta / Cyprus)
Languages: English B2 (upper-intermediate), Polish C1, Ukrainian native, Russian native

Summary: Nearly 5 years of commercial object-oriented C# experience. Currently building live-ops social casino
slot games at Bagelcode: reel mechanics, respins, UI and animations. Skilled in optimizing assets, animations and
rendering for stable frame rates, debugging gameplay and UI. Works in cross-functional teams (design, art, product)
via Git and code reviews. Passionate about slot games; wants to move into real-money iGaming slots. OOP foundation
transfers directly to TypeScript, PixiJS and HTML5 (no commercial PixiJS experience yet — do not claim it).

Experience:
1) Unity Developer — Bagelcode (Feb 2025 – present). Live-ops social casino slot games for iOS and Android.
   - Built an expanding-symbols mechanic over respins by layering a third, invisible slot machine above the main
     reels, so new symbols appear to spin over existing ones.
   - Optimized reel rendering: cut excess draw calls by fixing a misconfigured visible-symbol list that rendered
     hidden symbols behind the mask.
   - Implement slot features, responsive UI and animations for base game and meta layer; debug and fix gameplay/UI bugs.
   - Implemented meta-layer IAP for coin purchases; maintain analytics and ad SDKs.
   - Ship features and live-ops content on regular releases via Git and CI, with code reviews.
2) XR Developer — Volvo (Dec 2022 – Dec 2024). Enterprise VR/AR training applications.
   - Two training simulators: VR trainer (Unity XR, Oculus SDK, SteamVR) for Meta Quest and PC VR, and an AR workbench.
   - Integrated and optimized 3D assets and animations for stable VR/AR frame rates.
   - Custom highlight and outline shaders guiding trainees to the next part.
3) Unity Developer — Wake App (Nov 2021 – Nov 2022). Casual and hyper-casual mobile games.
   - .io-style multiplayer gameplay and zombie AI with shortest-route pathfinding.
   - Modular OOP zombie system with Zenject (DI) and object pooling for mass spawning.
   - Custom physics; integrated ads, IAP, analytics SDKs; code reviews.

Skills: C# (primary, LINQ), C++, Python; Zenject, object pooling, ScriptableObjects, NodeCanvas, Odin Inspector;
uGUI, DOTween, Mecanim, custom shaders; Unity Profiler, draw-call reduction, Addressables, frame-rate tuning;
Git, GitHub, Perforce, Plastic SCM, CI/CD; Unity, Unity XR, Unreal Engine 4, Oculus SDK, SteamVR, AR;
iOS, Android, IAP, Firebase, AppLovin MAX, Facebook SDK, GameAnalytics, Unity Services.

Education: BSc Computer Science, Polish-Japanese Academy of Information Technology (PJATK), Warsaw (2019–2023);
Unreal Engine course, XYZSchool (2021).
`.trim();

export function getCandidateProfile(): string {
  const fromEnv = (process.env.CANDIDATE_PROFILE ?? "").trim();
  return fromEnv || FALLBACK_PROFILE;
}
