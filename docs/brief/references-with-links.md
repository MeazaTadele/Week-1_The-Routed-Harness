# Reference lists with links

Copied unchanged from the assignment text Meaza pasted on 8 Dec 2026. The other files in this folder (`week1-brief-interim-final.md` and `TRP2-curriculum-the-gym.pdf`) lost the links when they were saved; this file keeps them. Nothing here was re-checked.

## Week 1 brief: References

The text names each source by the alias in bold below. All opened on 5 December 2026 unless an entry says otherwise.

- **Auto routers:** OpenRouter, [Auto and Auto Code routers](https://openrouter.ai/blog/announcements/auto-and-auto-code-routers/). Prefers changing effort over changing model because a switch rebuilds the cache.
- **Böckeler 2025:** Birgitta Böckeler, [Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html), martinfowler.com, 15 October 2025. A neutral definition of spec-driven development and its three levels.
- **Brier 1950:** Glenn W. Brier, [Verification of forecasts expressed in terms of probability](https://doi.org/10.1175/1520-0493%281950%29078%3C0001:VOFEIT%3E2.0.CO;2), Monthly Weather Review 78(1):1–3, 1950. The score applied to your predictions. Full text not opened.
- **Gateway free-tier limits:** OpenRouter, [API limits](https://openrouter.ai/docs/api-reference/limits). Free-tier request limits.
- **Harbor agents:** Harbor, [Pre-integrated agents](https://docs.harborframework.com/agents/pre-integrated-agents). Pi, mini-swe-agent and terminus-2 among them.
- **Harbor SWE-rebench dataset:** Harbor, [SWE-rebench leaderboard dataset](https://hub.harborframework.com/datasets/swe-rebench/swe-rebench-leaderboard/latest). The SWE-rebench task windows.
- **HarnessTax 2026:** Arena, [HarnessTax study](https://arena.ai/blog/coding-agents-harness-tax), September 2026. The same model cost up to 5x more in one harness than another at similar success.
- **Jev injection report 2026:** Pulumi, [Route every Claude Code message to the right model with Jev](https://www.pulumi.com/blog/route-every-claude-code-message-to-the-right-model-with-jev/), Pulumi blog. Reports the 73.5% result from an independent evaluation that was not opened.
- **Kapur 2026b:** Manish Kapur, [What is an agentic software factory?](https://www.sonarsource.com/resources/library/what-is-an-agentic-software-factory/), Sonar, 2 November 2026. Defines each term of the code confidence equation.
- **LangChain router:** LangChain, [How to build a model router in the harness](https://www.langchain.com/blog/how-to-build-a-model-router-in-the-harness). One routing choice per thread, A/B test on 973 threads.
- **LiteLLM Auto Router:** LiteLLM, [Auto Router feature history](https://docs.litellm.ai/docs/auto_router/feature_history.md). Gateway routing with session affinity and shadow evaluations.
- **Osmani Factory Model 2026:** Addy Osmani, [The factory model](https://addyosmani.com/blog/factory-model/), February 2026. Loop, harness and factory.
- **Pi extensions:** Pi, [Extension API](https://docs.pi.dev/latest/extensions). pi.setModel, model_select, before_provider_request.
- **pi-jev-router:** [pi-jev-router](https://pi.dev/packages/pi-jev-router?name=jev), Pi package, version 0.5.0. Once-per-session Jev routing.
- **Prompt caching prices A:** Anthropic, [Prompt caching](https://platform.claude.com/en/docs/build-with-claude/prompt-caching), Claude developer documentation. Cache read and write prices and lifetimes.
- **Prompt caching prices B:** OpenAI, [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching.md), API documentation.
- **Routing in the harness 2026:** Factory, [Model routing belongs in the harness](https://factory.com/news/model-routing-belongs-in-the-harness), August 2026. Cache-aware routing per turn and per worker; production results reported by the vendor.
- **RunPane:** RunPane, [What is a harness router](https://runpane.com/what-is-a-harness-router). Model router, harness router and agent manager compared.
- **Scrouting 2026:** [Scrouting](https://arxiv.org/pdf/2608.04804), arXiv 2608.04804, 2026. A no-router ablation that did as well as routing.
- **Shaukat 2026:** Sonar, [Sonar at AI Engineer New York](https://www.sonarsource.com/company/press-releases/sonar-at-ai-engineer-new-york/), press release, 8 October 2026, announcing Tariq Shaukat's keynote at AI Engineer New York, 14 October 2026. The earliest publication of the code confidence equation.
- **SWE-bench Verified retirement 2026:** OpenAI, [Why we no longer evaluate SWE-bench Verified](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/), February 2026.
- **SWE-rebench 2025:** Badertdinov and others, [SWE-rebench](https://arxiv.org/abs/2505.20411), arXiv 2505.20411, 2025. New GitHub tasks collected each month and judged by the repository's tests in a clean container.
- **T3 Code:** [T3 Code repository](https://github.com/pingdotgg/t3code). An open-source control plane for many coding agents; the user picks the agent and model.
- **TwinRouterBench 2026:** [TwinRouterBench](https://arxiv.org/html/2605.18859v1), arXiv 2605.18859, 2026. Per-step routing with cache costs on SWE-bench Verified.

## TRP2 Curriculum ("The Gym", 3 Dec 2026): References

Web sources were opened between 3 and 5 December 2026 unless an entry says otherwise.

- **Berkeley CS294 F25:** UC Berkeley RDI, [Agentic AI, Fall 2025](https://rdi.berkeley.edu/agentic-ai/f25), course page.
- **Böckeler 2025:** Birgitta Böckeler, [Understanding Spec-Driven-Development: Kiro, spec-kit, and Tessl](https://martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html), martinfowler.com, 15 October 2025. A neutral definition of the term and its three levels.
- **Boehm 1979:** Barry W. Boehm, "Guidelines for Verifying and Validating Software Requirements and Design Specifications", Proceedings of EURO IFIP 79, pp. 711–719, 1979. The earliest known statement of the two questions. Not available online; not opened.
- **Boehm 1984:** Barry W. Boehm, [Verifying and Validating Software Requirements and Design Specifications](https://doi.org/10.1109/MS.1984.233702), IEEE Software 1(1):75–88, 1984. The version most often cited; full text not opened.
- **Chen et al. 2021:** Mark Chen and others, [Evaluating Large Language Models Trained on Code](https://arxiv.org/abs/2107.03374), arXiv 2107.03374, 2021. Defines the unbiased pass@k estimator.
- **Cline, Kilo Code:** Morph, [Kilo Code vs Cline](https://www.morphllm.com/comparisons/kilo-code-vs-cline), comparison page.
- **Columbia E6998 2026:** Junfeng Yang, COMS E6998 Build an Agent Startup, Columbia University, Fall 2026, [assignments page](https://www.cs.columbia.edu/~junfeng/26fa-e6998/assignments.html).
- **Feng et al. 2025:** Kevin Feng, David McDonald and Amy Zhang, [Levels of Autonomy for AI Agents](https://arxiv.org/abs/2506.12469), arXiv 2506.12469, 14 June 2025.
- **Fortune Davos 2026:** Fortune, [report on Satya Nadella at Davos](https://fortune.com/2026/01/20/is-ai-a-bubble-satya-nadella-microsoft-ceo-new-knowledge-worker-davos-fink/), 20 January 2026.
- **Gauntlet AI:** Gauntlet AI, [program page](https://apply.gauntletai.com/).
- **Gorman 2025:** Jason Gorman, [Comprehension Debt: The Ticking Time Bomb of LLM-Generated Code](https://codemanship.wordpress.com/2025/09/30/comprehension-debt-the-ticking-time-bomb-of-llm-generated-code), Codemanship, 30 September 2025. The earliest use of the term found.
- **Grace et al. 2026:** Grace, Hadfield, Olivares and De Jonghe, [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), Anthropic Engineering, 9 January 2026.
- **HAL 2025:** Sayash Kapoor and others, [Holistic Agent Leaderboard](https://arxiv.org/abs/2510.11977), arXiv 2510.11977, 2025.
- **Huntley 2025:** Geoffrey Huntley, [Ralph Wiggum as a "software engineer"](https://ghuntley.com/ralph/), 14 July 2025. The origin of "back pressure" for agent loops.
- **IEEE 610.12 1990:** [IEEE Standard Glossary of Software Engineering Terminology](https://www.nist.gov/document/ieee-standard-glossary-software-engineering-terminology), IEEE Std 610.12-1990. Superseded by ISO/IEC/IEEE 24765:2017; whether 24765 words correctness the same way was not checked.
- **Jev router:** OpenRouter, [Jev router documentation](https://openrouter.ai/docs/guides/routing/routers/jev-router).
- **Kapur 2026a:** Manish Kapur, [Code is abundant, confidence is a formula](https://dev.to/dailycontext/code-is-abundant-confidence-is-a-formula-gn6), DEV (Daily Context), 12 October 2026. The first place the equation appears in its short form.
- **Kapur 2026b:** Manish Kapur, [What is an agentic software factory?](https://www.sonarsource.com/resources/library/what-is-an-agentic-software-factory/), Sonar, 2 November 2026.
- **Krakovna et al. 2020:** Victoria Krakovna and others, [Specification gaming: the flip side of AI ingenuity](https://deepmind.google/blog/specification-gaming-the-flip-side-of-ai-ingenuity/), DeepMind blog, 2020.
- **Kulal et al. 2019:** Sumith Kulal and others, [SPoC: Search-based Pseudocode to Code](https://arxiv.org/abs/1906.04908), NeurIPS 2019. The first use of pass@k; not opened.
- **Lee & See 2004:** John D. Lee and Katrina A. See, [Trust in Automation: Designing for Appropriate Reliance](https://doi.org/10.1518/hfes.46.1.50_30392), Human Factors 46(1):50–80, 2004.
- **McCarthy 2026:** Justin McCarthy, [Software Factories And The Agentic Moment](https://factory.strongdm.ai/), StrongDM, 6 February 2026. The earliest definition of an agentic software factory found.
- **Mohan interview:** Google, [interview with Varun Mohan on Google Antigravity](https://blog.google/innovation-and-ai/technology/developers-tools/google-antigravity-varun-mohan/), Google blog.
- **Muir 1987:** Bonnie M. Muir, "Trust between humans and machines, and the design of decision aids", International Journal of Man-Machine Studies 27(5–6):527–539, 1987. Earlier work on calibrated trust that Lee & See 2004 builds on; not opened.
- **Naylor 2026:** Brooks Naylor, [What is zero-trust verification in software delivery?](https://www.sonarsource.com/resources/library/zero-trust-verification-in-software-delivery/), Sonar, 29 September 2026.
- **NIST AI RMF 2023:** NIST, [Artificial Intelligence Risk Management Framework (AI RMF 1.0)](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-1.pdf), NIST AI 100-1, January 2023. Quotes ISO 9000:2015 on validation and ISO/IEC TS 5723:2022 on reliability; the ISO standards themselves were not opened.
- **NIST CSRC glossary:** NIST Computer Security Resource Center, [glossary entry for verification](https://csrc.nist.gov/glossary/term/verification), quoting ISO 9000.
- **Osmani 2026:** Addy Osmani, [Comprehension Debt: the hidden cost of AI generated code](https://addyosmani.com/blog/comprehension-debt/), 14 March 2026.
- **Osmani Light and Dark 2026:** Addy Osmani, [Software Factories, Light and Dark](https://addyosmani.com/blog/software-factories/), 20 July 2026.
- **Ostroff et al. 2004:** Jonathan S. Ostroff, David Makalsky and Richard F. Paige, Agile Specification-Driven Development, Extreme Programming and Agile Processes in Software Engineering (XP 2004), Springer LNCS, 2004. The earliest use of the term found; not opened.
- **Pi:** Armin Ronacher, [blog post on Pi](https://lucumr.pocoo.org/2026/1/31/pi.md), 31 January 2026.
- **Pi Jev extension:** [pi-jev-router](https://pi.dev/packages/%40caph42/pi-jev-router?name=pi-tasks), Pi package registry.
- **Pragmatic Engineer 2026:** The Pragmatic Engineer, [newsletter issue, November 2026](https://newsletter.pragmaticengineer.com/p/software-engineering-after-code-becomes).
- **Rabanser et al. 2026:** Stephan Rabanser and others, [study of AI agent reliability](https://arxiv.org/abs/2602.16666), arXiv 2602.16666, 2026 (ICML 2026).
- **Shapiro 2026:** Dan Shapiro, [The Five Levels: from Spicy Autocomplete to the Dark Factory](https://www.danshapiro.com/blog/2026/01/the-five-levels-from-spicy-autocomplete-to-the-software-factory/), 23 January 2026.
- **Shaukat 2026:** Sonar, [Sonar at AI Engineer New York](https://www.sonarsource.com/company/press-releases/sonar-at-ai-engineer-new-york/), press release, 8 October 2026, announcing Tariq Shaukat's keynote "The Machine that Changed the World, vAI" ([talk page](https://ai.engineer/nyc/2026/talks/sonar)), AI Engineer New York, 14 October 2026. The earliest publication of the code confidence equation.
- **SpecDriven origins:** SpecDriven, [Origins of spec-driven development](https://specdriven.com/origins), web page. Traces the term to Ostroff et al. 2004.
- **Stanford CS146S:** Stanford University, CS146S The Modern Software Developer, [course site](https://themodernsoftware.dev/). Grading weights not confirmed.
- **Stanford MS&E 203:** Stanford University, MS&E 203, [course page](https://web.stanford.edu/class/msande203).
- **T3 Code:** Flavio Copes, [T3 Code](https://flaviocopes.com/t3-code.md), overview.
- **τ-bench 2024:** Shunyu Yao and others, [τ-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains](https://arxiv.org/abs/2406.12045), arXiv 2406.12045, 2024. Defines pass^k.
- **Uesato et al. 2022:** Jonathan Uesato and others, [Solving math word problems with process- and outcome-based feedback](https://arxiv.org/abs/2211.14275), arXiv 2211.14275, 2022.
- **Zhang et al. 2019:** Jie M. Zhang, Mark Harman, Lei Ma and Yang Liu, [Machine Learning Testing: Survey, Landscapes and Horizons](https://arxiv.org/abs/1906.10742), arXiv 1906.10742, 2019.
- **Zheng et al. 2023:** Lianmin Zheng and others, [Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena](https://arxiv.org/abs/2306.05685), arXiv 2306.05685, 2023.

## Differences between the two lists (noticed, not resolved)

- `pi-jev-router`: the brief links `pi.dev/packages/pi-jev-router?name=jev`; the curriculum links `pi.dev/packages/%40caph42/pi-jev-router`. The package may be published as `@caph42/pi-jev-router`. To check before any install.
- `Routing in the harness 2026`: the brief links `factory.com/news/...`; the planning chat had found it at `factory.ai/news/...`. To check before citing.
- `T3 Code`: the brief cites the repository; the curriculum cites an overview by Flavio Copes.
