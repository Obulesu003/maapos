# Claude Code Complete Guide

> Your setup: Claude Code Opus 4.6 + 45 Global Skills + CCPM Project Manager + Agent Teams + MCP Plugins

---

## Table of Contents

1. [Quick Reference Card](#1-quick-reference-card)
2. [Understanding the Stack](#2-understanding-the-stack)
3. [Skills — Your AI Knowledge Library](#3-skills--your-ai-knowledge-library)
4. [CCPM — Spec-Driven Project Management](#4-ccpm--spec-driven-project-management)
5. [Agent Teams — Parallel AI Workforce](#5-agent-teams--parallel-ai-workforce)
6. [Custom Agents — Specialized Workers](#6-custom-agents--specialized-workers)
7. [MCP Plugins](#7-mcp-plugins)
8. [The Power Combos — Skills + Teams + CCPM Together](#8-the-power-combos--skills--teams--ccpm-together)
9. [Workflow Playbooks](#9-workflow-playbooks)
10. [Context Management](#10-context-management)
11. [Tips, Anti-Patterns, and Cost Control](#11-tips-anti-patterns-and-cost-control)
12. [File Map — Where Everything Lives](#12-file-map--where-everything-lives)

---

## 1. Quick Reference Card

### Everyday Commands

| What you want | Command |
|---------------|---------|
| **Create a feature spec** | `/pm:prd-new my-feature` |
| **Turn spec into epic** | `/pm:prd-parse my-feature` |
| **Break epic into tasks** | `/pm:epic-decompose my-feature` |
| **Push to GitHub** | `/pm:epic-sync my-feature` |
| **Start parallel work** | `/pm:epic-start my-feature` |
| **Check progress** | `/pm:epic-status my-feature` |
| **Merge when done** | `/pm:epic-merge my-feature` |
| **Daily standup** | `/pm:standup` |
| **Run tests** | `/testing:run` |
| **Load project context** | `/context:prime` |
| **Generate a PDF** | `/pdf` |
| **Create a slide deck** | `/pptx` |
| **Debug an issue** | `/systematic-debugging` |
| **Plan before coding** | `/writing-plans` |

### Status & Monitoring

| Command | Shows |
|---------|-------|
| `/pm:status` | Full project overview |
| `/pm:in-progress` | All active work |
| `/pm:blocked` | Stuck items with reasons |
| `/pm:next` | What to work on next |
| `/pm:search <query>` | Find issues/epics |

---

## 2. Understanding the Stack

Your Claude Code setup has four layers that work together:

```
┌─────────────────────────────────────────────────┐
│              YOU (Natural Language)               │
├─────────────────────────────────────────────────┤
│                 CLAUDE CODE                       │
│  ┌───────────┐ ┌───────────┐ ┌───────────────┐  │
│  │  45 Skills │ │   CCPM    │ │  Agent Teams  │  │
│  │ (Knowledge)│ │ (Workflow)│ │  (Parallel)   │  │
│  └───────────┘ └───────────┘ └───────────────┘  │
│  ┌───────────┐ ┌───────────┐ ┌───────────────┐  │
│  │  4 Agents  │ │    MCP    │ │  Git/GitHub   │  │
│  │(Specialists│ │ (Plugins) │ │ (Integration) │  │
│  └───────────┘ └───────────┘ └───────────────┘  │
└─────────────────────────────────────────────────┘
```

| Layer | What it does | When it activates |
|-------|-------------|-------------------|
| **Skills** | Inject domain knowledge and best practices | Automatically when relevant, or via `/skill-name` |
| **CCPM** | Structured PRD → Epic → Tasks → GitHub workflow | Via `/pm:*` commands |
| **Agent Teams** | Multiple Claude instances working in parallel | When you create a team or CCPM launches parallel agents |
| **Custom Agents** | Specialized workers (code-analyzer, test-runner, etc.) | Called by CCPM or manually via Task tool |
| **MCP Plugins** | External tool integrations (memory, etc.) | Automatically available |

---

## 3. Skills — Your AI Knowledge Library

### What Are Skills?

Skills are markdown files that teach Claude specialized knowledge. They live at `~/.claude/skills/` (global) and `.claude/skills/` (project). When you ask Claude to do something, matching skills auto-load into context.

### Your 45 Installed Skills

#### Document Creation
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `/pdf` | "Create a PDF", "read this PDF" | Read, create, merge, split, watermark, OCR PDFs |
| `/pptx` | "Make a presentation", "slide deck" | Create/edit PowerPoint presentations |
| `/docx` | "Write a Word doc", "create a report" | Create/edit Word documents with formatting |
| `/xlsx` | "Make a spreadsheet", "create Excel" | Create/edit spreadsheets with formulas & charts |

#### Frontend & Design
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `frontend-design` | "Build a web UI", "create a page" | Production-grade UI with high design quality |
| `web-design-guidelines` | "Review my UI", "audit UX" | Web Interface Guidelines compliance |
| `canvas-design` | "Create a poster", "design art" | Visual art in PNG/PDF |
| `brand-guidelines` | "Apply brand colors" | Anthropic brand standards |
| `theme-factory` | "Style this", "apply a theme" | 10 pre-set themes for any artifact |
| `web-artifacts-builder` | "Complex web app" | Multi-component React artifacts |
| `vercel-react-best-practices` | "React component", "Next.js" | Performance-optimized React/Next.js |
| `vercel-composition-patterns` | "Refactor components" | Scalable React composition |
| `vercel-react-native-skills` | "React Native app" | Mobile performance patterns |

#### Development Workflow
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `systematic-debugging` | Any bug, test failure, unexpected behavior | 4-phase debugging methodology |
| `test-driven-development` | "Write tests", "TDD" | Tests before implementation |
| `writing-plans` | "Plan this feature" | Structured implementation plans |
| `executing-plans` | "Execute this plan" | Batch execution with review checkpoints |
| `dispatching-parallel-agents` | 2+ independent tasks | Parallel subagent orchestration |
| `subagent-driven-development` | Multi-task implementation | Fresh subagent per task with review |
| `verification-before-completion` | About to claim "done" | Evidence before assertions |
| `finishing-a-development-branch` | "Merge", "PR", "done with branch" | Structured branch completion |
| `using-git-worktrees` | "Isolate this work" | Git worktree management |
| `receiving-code-review` | Got review feedback | Rigorous review response |
| `requesting-code-review` | "Review my code" | Structured code review |

#### Brainstorming & Planning
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `brainstorming` | Any creative work before implementation | Explores intent and requirements first |
| `doc-coauthoring` | "Write documentation" | Structured doc co-authoring |
| `internal-comms` | "Write a status report" | Internal communication templates |
| `algorithmic-art` | "Create generative art" | p5.js art with seeded randomness |
| `slack-gif-creator` | "Make a GIF for Slack" | Animated GIFs optimized for Slack |

#### Infrastructure & Database
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `mcp-builder` | "Build an MCP server" | MCP server development guide |
| `supabase-postgres-best-practices` | "Postgres query", "database" | Postgres optimization |
| `skill-creator` | "Create a new skill" | Skill authoring guide |
| `writing-skills` | "Edit a skill" | Skill editing and deployment |

#### Expo / React Native
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `building-native-ui` | "Build native app UI" | Expo Router UI guide |
| `native-data-fetching` | "API call", "fetch data" | Network requests & caching |
| `upgrading-expo` | "Upgrade Expo" | SDK version migration |
| `expo-api-routes` | "API routes in Expo" | Expo Router API routes |
| `expo-dev-client` | "Dev client", "TestFlight" | Development client builds |
| `expo-tailwind-setup` | "Tailwind in Expo" | NativeWind v5 setup |
| `expo-cicd-workflows` | "CI/CD for Expo" | EAS workflow YAML |
| `expo-deployment` | "Deploy Expo app" | App Store / Play Store deployment |
| `use-dom` | "DOM components" | Web code in native webview |

#### Meta Skills
| Skill | Trigger | What it does |
|-------|---------|-------------|
| `using-superpowers` | Start of conversation | Skill discovery and usage |
| `template-skill` | Creating skills from scratch | Minimal skill template |

### How Skills Auto-Activate

You don't need to call skills manually. Claude reads your request and loads matching skills automatically based on their `description` field.

```
You say: "I have a bug in the login flow"
Claude loads: systematic-debugging, test-driven-development
Claude follows: 4-phase debugging methodology automatically
```

```
You say: "Build me a dashboard page"
Claude loads: frontend-design, vercel-react-best-practices, web-design-guidelines
Claude follows: Design principles + React patterns automatically
```

### Manual Invocation

For explicit control, use slash commands:

```
/pdf                    → Force-load PDF skill
/systematic-debugging   → Force-load debugging methodology
/writing-plans          → Force-load planning workflow
```

### Skill Chaining (Automatic Workflows)

Skills reference each other to form pipelines:

```
brainstorming
    ↓
writing-plans → subagent-driven-development → test-driven-development
    ↓                                              ↓
executing-plans                          verification-before-completion
    ↓                                              ↓
finishing-a-development-branch ←───────────────────┘
```

When you say "Build feature X", Claude automatically chains:
1. **brainstorming** — explore requirements
2. **writing-plans** — create implementation plan
3. **subagent-driven-development** — execute with parallel agents
4. **test-driven-development** — write tests first for each piece
5. **verification-before-completion** — verify everything works
6. **finishing-a-development-branch** — clean merge/PR

### Managing Skills

```bash
npx skills ls -g                    # List all global skills
npx skills ls -g -a claude-code     # Filter for Claude Code only
npx skills find                     # Search for new skills interactively
npx skills find "nextjs"            # Search by keyword
npx skills add owner/repo -g --all  # Install a new skill pack globally
npx skills remove -g skill-name     # Remove a global skill
npx skills update                   # Update all skills to latest
npx skills check                    # Check for available updates
```

### Creating Your Own Skills

```bash
npx skills init my-skill            # Creates my-skill/SKILL.md template
```

SKILL.md structure:
```yaml
---
name: my-skill
description: When Claude should auto-load this skill
argument-hint: [optional-arg]
user-invocable: true
---

# My Skill

Instructions Claude follows when this skill is active...
```

Key tips:
- Keep SKILL.md under 500 lines; use supporting files for reference material
- Write a clear `description` — this determines when auto-loading triggers
- Use `disable-model-invocation: true` for dangerous/destructive skills
- Use `context: fork` for heavy skills (runs in isolated subagent)

---

## 4. CCPM — Spec-Driven Project Management

### The Big Picture

CCPM turns vague feature ideas into tracked, parallel-executed, GitHub-integrated development:

```
PRD (What to build)
 ↓  /pm:prd-new
 ↓  /pm:prd-parse
Epic (How to build it)
 ↓  /pm:epic-decompose
Tasks (Individual work items)
 ↓  /pm:epic-sync
GitHub Issues (Tracked & visible)
 ↓  /pm:epic-start
Parallel Agents (Multiple AI workers)
 ↓  /pm:epic-merge
Merged to Main (Shipped)
```

### Phase 1: Discovery — Create a PRD

```
/pm:prd-new user-authentication
```

Claude guides you through an interactive brainstorming session covering:
- Executive Summary
- Problem Statement
- User Stories
- Functional Requirements
- Non-Functional Requirements
- Success Criteria
- Constraints & Dependencies

**Output:** `.claude/prds/user-authentication.md`

### Phase 2: Planning — Convert PRD to Epic

```
/pm:prd-parse user-authentication
```

Claude analyzes the PRD and produces a technical implementation plan:
- Architecture Decisions
- Technical Approach (Frontend/Backend/Infra)
- Implementation Strategy
- Task Breakdown Preview
- Effort Estimates

**Output:** `.claude/epics/user-authentication/epic.md`

### Phase 3: Decomposition — Break into Tasks

```
/pm:epic-decompose user-authentication
```

Creates concrete, numbered task files (aiming for 10 or fewer):
- Each task is 1-3 days of work
- Dependencies tracked (`depends_on: [001, 002]`)
- Parallel-safe flags (`parallel: true`)
- Conflict tracking (`conflicts_with: [003]`)

**Output:** `.claude/epics/user-authentication/001.md`, `002.md`, `003.md`, ...

### Phase 4: GitHub Sync — Push to Issues

```
/pm:epic-sync user-authentication
```

This command:
1. Creates a GitHub epic issue with labels
2. Creates sub-issues for each task
3. Renames local task files to match GitHub issue numbers
4. Creates `github-mapping.md` to track all IDs
5. Creates a git branch `epic/user-authentication`
6. Optionally creates a worktree at `../epic-user-authentication`

### Phase 5: Execution — Launch Parallel Agents

```
/pm:epic-start user-authentication
```

This is where the magic happens:
1. Identifies tasks with no unmet dependencies
2. Analyzes each task for independent work streams
3. Launches parallel agents (one per stream)
4. Each agent works on its assigned files
5. Agents coordinate via commits and progress files

Monitor progress:
```
/pm:epic-status user-authentication
```

Sync progress to GitHub (posts detailed update comments):
```
/pm:issue-sync 42
```

### Phase 6: Integration — Merge to Main

```
/pm:epic-merge user-authentication
```

This command:
1. Runs tests (recommended)
2. Updates all documentation
3. Merges epic branch to main
4. Removes worktree
5. Deletes branch
6. Archives epic data
7. Closes all GitHub issues

### One-Shot Mode (Speed Run)

For simpler features, skip the step-by-step:
```
/pm:prd-new my-feature
/pm:prd-parse my-feature
/pm:epic-oneshot my-feature    # Decompose + Sync + Start in one command
```

### Individual Issue Workflow

For working on a single issue:
```
/pm:issue-analyze 42           # Identify parallel work streams
/pm:issue-start 42             # Launch agents for the issue
/pm:issue-sync 42              # Push progress to GitHub
/pm:issue-close 42             # Mark complete
```

### All CCPM Commands Reference

#### PRD Commands
| Command | Purpose |
|---------|---------|
| `/pm:prd-new <name>` | Create new PRD via brainstorming |
| `/pm:prd-parse <name>` | Convert PRD to technical epic |
| `/pm:prd-list` | List all PRDs |
| `/pm:prd-status <name>` | Check PRD status |
| `/pm:prd-edit <name>` | Edit existing PRD |

#### Epic Commands
| Command | Purpose |
|---------|---------|
| `/pm:epic-decompose <name>` | Break epic into tasks |
| `/pm:epic-sync <name>` | Push to GitHub issues |
| `/pm:epic-start <name>` | Launch parallel execution |
| `/pm:epic-start-worktree <name>` | Start with git worktree |
| `/pm:epic-oneshot <name>` | Decompose + Sync + Start |
| `/pm:epic-status <name>` | Monitor execution progress |
| `/pm:epic-show <name>` | View epic details |
| `/pm:epic-refresh <name>` | Recalculate progress |
| `/pm:epic-edit <name>` | Edit epic |
| `/pm:epic-merge <name>` | Merge completed epic to main |
| `/pm:epic-close <name>` | Close epic without merge |
| `/pm:epic-list` | List all epics |

#### Issue Commands
| Command | Purpose |
|---------|---------|
| `/pm:issue-analyze <num>` | Identify parallel streams |
| `/pm:issue-start <num>` | Launch agents for issue |
| `/pm:issue-sync <num>` | Push progress to GitHub |
| `/pm:issue-show <num>` | View issue details |
| `/pm:issue-edit <num>` | Edit issue |
| `/pm:issue-status <num>` | Check issue status |
| `/pm:issue-close <num>` | Close issue |
| `/pm:issue-reopen <num>` | Reopen closed issue |

#### Monitoring Commands
| Command | Purpose |
|---------|---------|
| `/pm:status` | Full project status |
| `/pm:standup` | Daily standup report |
| `/pm:in-progress` | All active work |
| `/pm:blocked` | Blocked items |
| `/pm:next` | Next available work |
| `/pm:search <query>` | Search issues and epics |
| `/pm:validate` | Validate CCPM file integrity |

#### Utility Commands
| Command | Purpose |
|---------|---------|
| `/pm:init` | Initialize CCPM in new project |
| `/pm:sync` | General sync operation |
| `/pm:import` | Import existing GitHub issues |
| `/pm:clean` | Archive completed, remove stale |
| `/pm:help` | Full command reference |

---

## 5. Agent Teams — Parallel AI Workforce

### What Are Agent Teams?

Agent Teams let you spawn multiple Claude Code instances that work simultaneously, communicate with each other, and coordinate through a shared task list. One session is the **team lead**, others are **teammates**.

### When to Use Teams

| Scenario | Use Teams? |
|----------|-----------|
| Single file edit | No — just do it |
| 2-3 related changes | Maybe — subagents suffice |
| Multi-file feature with independent parts | Yes |
| Research from multiple angles | Yes |
| Debugging with competing hypotheses | Yes |
| Frontend + Backend + Tests simultaneously | Yes |

### Creating a Team

```
"Create a team to build the authentication feature"
```

Or explicitly:
```
"Create a team called auth-feature with a frontend specialist, a backend specialist, and a test writer"
```

Claude will:
1. `TeamCreate` — initialize the team
2. `TaskCreate` — define work items
3. `Task` with `team_name` — spawn teammates
4. `TaskUpdate` — assign tasks to teammates
5. `SendMessage` — coordinate work

### Team Communication

```
┌──────────────┐         ┌──────────────┐
│  Team Lead   │◄──────►│  Frontend    │
│  (You talk   │         │  Specialist  │
│   to this)   │◄──────►│              │
│              │         └──────────────┘
│              │         ┌──────────────┐
│              │◄──────►│  Backend     │
│              │         │  Specialist  │
│              │         └──────────────┘
│              │         ┌──────────────┐
│              │◄──────►│  Test Writer │
│              │         └──────────────┘
└──────────────┘
```

- **Direct messages** — lead ↔ specific teammate
- **Broadcasts** — lead → all teammates (use sparingly, expensive)
- **Task list** — shared board all teammates can read/update
- **Shutdown** — lead sends graceful shutdown when done

### Team Lifecycle

```
1. Create team              → TeamCreate
2. Define tasks             → TaskCreate (multiple)
3. Set dependencies         → TaskUpdate (addBlockedBy)
4. Spawn teammates          → Task tool with team_name
5. Assign work              → TaskUpdate (set owner)
6. Teammates work           → They commit, update tasks
7. Monitor progress         → TaskList, read messages
8. Teammates finish         → They mark tasks completed
9. Review & integrate       → Lead validates, merges
10. Shutdown team           → SendMessage shutdown_request
11. Clean up                → TeamDelete
```

### Best Practices for Teams

**Team Composition:**
- 2-4 teammates is the sweet spot (more = more coordination overhead)
- 5-6 tasks per teammate is optimal
- Give each teammate a clear role and file ownership

**Task Design:**
- Tasks should be self-contained with clear deliverables
- Too small = coordination overhead exceeds benefit
- Too large = teammates work too long without check-ins
- Include specific files each teammate should modify

**Avoiding Conflicts:**
- Never have two teammates editing the same file
- Break work by file/module ownership
- Use task dependencies to create execution waves:
  ```
  Wave 1: Database schema + API types (no conflicts)
  Wave 2: API endpoints (depends on Wave 1)
  Wave 3: Frontend components (depends on Wave 2)
  Wave 4: Integration tests (depends on all)
  ```

**Communication:**
- Be explicit in task descriptions — teammates don't share your conversation history
- Include file paths, expected outputs, and constraints
- Reference specific skills teammates should use

**Cost Awareness:**
- Solo session ≈ 200k tokens
- 3-person team ≈ 800k tokens
- Plan thoroughly before spawning (planning is cheap, execution is expensive)

---

## 6. Custom Agents — Specialized Workers

### Your Installed Agents

Located in `.claude/agents/`:

#### Code Analyzer (`code-analyzer.md`)
- **Role:** Elite bug hunting specialist
- **When:** Review code changes, trace logic, find security issues
- **Finds:** Null references, race conditions, resource leaks, XSS, SQL injection
- **Output:** Risk-ranked findings (Critical/High/Medium/Low)

#### File Analyzer (`file-analyzer.md`)
- **Role:** Information extraction specialist
- **When:** Analyze logs, verbose outputs, large file summaries
- **Capability:** 80-90% token reduction while preserving 100% critical info

#### Parallel Worker (`parallel-worker.md`)
- **Role:** Parallel execution coordinator
- **When:** CCPM launches parallel agents for an epic/issue
- **Manages:** Work stream coordination, dependency resolution, conflict detection

#### Test Runner (`test-runner.md`)
- **Role:** Test execution and analysis
- **When:** After code changes, via `/testing:run`
- **Supports:** Jest, Mocha, Pytest, PHPUnit, RSpec, Go test, and more
- **Output:** Categorized results with actionable fix suggestions

### How Agents Are Used

Agents are invoked automatically by CCPM and skills, or manually:

```
"Analyze this code for bugs"     → code-analyzer agent
"Run the tests"                  → test-runner agent
"Summarize this log file"        → file-analyzer agent
```

CCPM's `/pm:epic-start` automatically uses the **parallel-worker** agent to coordinate multiple work streams.

---

## 7. MCP Plugins

### Installed: claude-mem (Persistent Memory)

Your Claude Code has the `claude-mem` MCP plugin which provides persistent cross-session memory.

**Key Commands:**
| Skill | Purpose |
|-------|---------|
| `/claude-mem:mem-search` | Search memory for past solutions |
| `/claude-mem:make-plan` | Create implementation plan with docs discovery |
| `/claude-mem:do` | Execute a plan using subagents |

**Automatic Usage:**
- Claude can save important findings: "Remember that the auth module uses JWT"
- Claude can recall past work: "How did we solve the caching issue?"
- Memory persists across sessions

**Natural Language:**
```
"Did we already solve this?"
"How did we do X last time?"
"Remember this approach for later"
```

---

## 8. The Power Combos — Skills + Teams + CCPM Together

### Combo 1: Full Feature Pipeline

The most powerful workflow chains everything together:

```
Step 1: /pm:prd-new payment-system
        → brainstorming skill auto-activates
        → Claude explores requirements thoroughly before writing

Step 2: /pm:prd-parse payment-system
        → writing-plans skill influences the technical breakdown
        → Architecture decisions informed by best practices

Step 3: /pm:epic-decompose payment-system
        → Tasks sized for parallel execution
        → Dependencies mapped automatically

Step 4: /pm:epic-sync payment-system
        → GitHub issues created with full context
        → Branch and worktree ready

Step 5: /pm:epic-start payment-system
        → dispatching-parallel-agents skill activates
        → Multiple Claude instances spawn
        → Each uses test-driven-development skill
        → Each uses systematic-debugging when issues arise
        → verification-before-completion runs before marking done

Step 6: /pm:epic-merge payment-system
        → finishing-a-development-branch skill guides the merge
        → All issues closed, branch cleaned up
```

### Combo 2: Team + Skills Debug Session

```
"Create a team to debug the checkout failure"

Team Lead creates:
  - Teammate A: "Investigate database queries" (uses systematic-debugging)
  - Teammate B: "Investigate API responses" (uses systematic-debugging)
  - Teammate C: "Investigate frontend state" (uses systematic-debugging)

Each teammate independently:
  1. Follows the 4-phase debugging methodology
  2. Reports findings back to lead
  3. Lead synthesizes and applies fix
  4. verification-before-completion confirms the fix
```

### Combo 3: Document Generation Pipeline

```
"Create a technical report about our API"

Claude chains:
  1. brainstorming → explores what to cover
  2. doc-coauthoring → structures the content
  3. /pdf or /docx → generates the deliverable
  4. theme-factory → applies professional styling
```

### Combo 4: CCPM + Memory Across Sessions

```
Session 1:
  /pm:prd-new feature-x
  /pm:prd-parse feature-x
  → Claude automatically saves key decisions to memory

Session 2 (next day):
  /context:prime                    # Load project context
  "What did we decide about feature-x?"
  → claude-mem retrieves past decisions
  /pm:epic-decompose feature-x     # Continue where you left off
```

---

## 9. Workflow Playbooks

### Playbook A: Solo Development (Most Common)

For everyday feature work without teams:

```
1. /context:prime                          # Load project context (start of session)
2. "Build a user settings page"            # Natural language request
   → brainstorming activates               # Explores requirements
   → writing-plans activates               # Creates implementation plan
   → frontend-design activates             # UI best practices
   → test-driven-development activates     # Tests first
3. Claude implements with automatic skill guidance
4. /testing:run                            # Verify everything works
5. /pm:issue-sync 42                       # Update GitHub if tracking
```

### Playbook B: Planned Feature (Medium Complexity)

For features that need structure but not full teams:

```
1. /pm:prd-new feature-name                # Brainstorm requirements
2. /pm:prd-parse feature-name              # Technical planning
3. /pm:epic-decompose feature-name         # Break into tasks
4. /pm:epic-sync feature-name              # Push to GitHub
5. /pm:issue-start 42                      # Work on first issue
   → Parallel agents handle sub-streams
6. /pm:issue-sync 42                       # Update GitHub
7. /pm:issue-start 43                      # Next issue
8. ... repeat until done ...
9. /pm:epic-merge feature-name             # Ship it
```

### Playbook C: Team Sprint (High Complexity)

For large features requiring multiple parallel agents:

```
1. /pm:prd-new big-feature                 # Comprehensive spec
2. /pm:prd-parse big-feature               # Technical architecture
3. /pm:epic-decompose big-feature          # 8-10 tasks
4. /pm:epic-sync big-feature               # GitHub + branch

5. "Create a team to execute the big-feature epic"
   → Team Lead breaks tasks into streams
   → Spawns 3-4 specialist teammates
   → Each works on their assigned files
   → All use TDD and verification skills

6. Monitor: /pm:epic-status big-feature
7. Sync:    /pm:issue-sync <number>        # For each completed issue
8. Merge:   /pm:epic-merge big-feature
```

### Playbook D: Bug Investigation

```
1. "There's a bug in the payment flow"
   → systematic-debugging activates

2. Phase 1: Reproduce
   → Claude reproduces the issue

3. Phase 2: Diagnose
   → May spawn investigation team:
     - Agent A: Database layer
     - Agent B: API layer
     - Agent C: Frontend layer

4. Phase 3: Fix
   → test-driven-development: Write failing test first
   → Implement fix
   → verification-before-completion: Confirm fix

5. Phase 4: Validate
   → /testing:run
   → /pm:issue-close <number>
```

### Playbook E: Documentation Sprint

```
1. /context:create                         # Generate full project context
2. "Create technical documentation for the API"
   → doc-coauthoring activates
   → brainstorming for structure
3. /docx                                   # Word document output
   OR
   /pdf                                    # PDF output
4. /theme-factory                          # Apply professional theme
```

---

## 10. Context Management

### First Time Setup

```
/context:create
```

Generates 9 context files in `.claude/context/`:
- `progress.md` — Current project status
- `project-structure.md` — Directory layout
- `tech-context.md` — Dependencies and tools
- `system-patterns.md` — Architectural patterns
- `product-context.md` — Product requirements
- `project-brief.md` — Scope and goals
- `project-overview.md` — Features and capabilities
- `project-vision.md` — Long-term direction
- `project-style-guide.md` — Coding standards

### Starting Each Session

```
/context:prime
```

Loads all context files so Claude understands your project from the start.

### After Major Changes

```
/context:update
```

Refreshes context files with latest codebase changes.

### Cross-Session Memory (claude-mem)

Claude-mem provides persistent memory beyond context files:

```
# Save something important
"Remember that we chose JWT over sessions for auth"

# Recall later (even in a new session)
"What auth approach did we choose?"
/claude-mem:mem-search "authentication approach"
```

---

## 11. Tips, Anti-Patterns, and Cost Control

### Top Tips

1. **Start every session with `/context:prime`** — gives Claude full project awareness
2. **Let skills auto-activate** — don't micromanage; just describe what you need
3. **Use natural language** — "debug this", "build a dashboard", "plan this feature"
4. **Plan before parallelizing** — planning is cheap (one agent), execution is expensive (many agents)
5. **Use the 80/20 rule** — 80% planning, 20% execution
6. **Keep tasks focused** — one concern per task, clear file ownership
7. **Commit early and often** — smaller commits = fewer conflicts in parallel work
8. **Let CCPM track progress** — use `/pm:issue-sync` to keep GitHub updated
9. **Save key decisions to memory** — "Remember this approach" for cross-session recall
10. **Review before merging** — use `verification-before-completion` skill

### Anti-Patterns to Avoid

| Don't | Do Instead |
|-------|-----------|
| Create a slash command for everything | Use natural language; skills auto-activate |
| Spawn teams for simple tasks | Use subagents or just do it directly |
| Have 2 teammates edit the same file | Break work by file ownership |
| Write monolithic SKILL.md (500+ lines) | Split into supporting reference files |
| Skip the PRD phase | Even 10 minutes of spec saves hours of rework |
| Run unattended teams indefinitely | Check in regularly; redirect bad approaches |
| Force push or skip verification | Let the workflow validate at each step |
| Use absolute paths in docs/issues | Always use relative paths |
| Ignore blocked items | `/pm:blocked` shows what needs attention |
| Amend commits during parallel work | Always create new commits |

### Cost Control

| Action | Token Cost | Tip |
|--------|-----------|-----|
| Solo conversation | ~200k tokens | Cheapest; use for most work |
| Single subagent | ~50-100k tokens | Good for focused research/tasks |
| 3-person team | ~800k tokens | Only for truly parallel work |
| 5-person team | ~1.5M tokens | Reserve for large epics |
| Skill auto-loading | ~2% context window | Free; loaded only when relevant |

**Cost-saving strategies:**
- Plan thoroughly before spawning teams (one agent planning vs. many agents replanning)
- Use `context: fork` in heavy skills to isolate context
- Kill idle teammates promptly (`SendMessage` shutdown)
- Use CCPM's dependency system to avoid redundant work
- Prefer subagents over teams for isolated tasks

---

## 12. File Map — Where Everything Lives

### Global (Available in All Projects)

```
~/.claude/
├── settings.json               # Global settings + env vars
├── skills/                     # 45 globally installed skills
│   ├── pdf/
│   ├── systematic-debugging/
│   ├── frontend-design/
│   ├── writing-plans/
│   └── ... (45 total)
├── plugins/                    # MCP plugins (claude-mem)
└── teams/                      # Active agent teams (temporary)
    └── {team-name}/
        └── config.json
```

### Project-Level (This Project)

```
.claude/
├── settings.json               # Project settings
├── settings.local.json         # Local overrides (gitignored)
├── ccpm.config                 # GitHub repo configuration
├── agents/                     # Custom agent definitions
│   ├── code-analyzer.md
│   ├── file-analyzer.md
│   ├── parallel-worker.md
│   └── test-runner.md
├── commands/                   # Slash commands
│   ├── pm/                    # /pm:* commands (30+)
│   ├── context/               # /context:* commands
│   ├── testing/               # /testing:* commands
│   ├── code-rabbit.md         # /code-rabbit
│   ├── prompt.md              # /prompt
│   └── re-init.md             # /re-init
├── rules/                      # Operational rules (always loaded)
│   ├── agent-coordination.md
│   ├── branch-operations.md
│   ├── datetime.md
│   ├── github-operations.md
│   └── ... (11 total)
├── hooks/                      # Git/bash hooks
├── scripts/                    # Helper scripts
├── context/                    # Project context docs
├── prds/                       # Product requirement documents
└── epics/                      # Implementation epics
    └── {feature}/
        ├── epic.md
        ├── {task}.md
        └── updates/
```

---

## Quick Start Checklist

- [ ] Start session: `/context:prime`
- [ ] For features: `/pm:prd-new` → `/pm:prd-parse` → `/pm:epic-oneshot`
- [ ] For bugs: Just describe it — `systematic-debugging` auto-activates
- [ ] For docs: `/pdf`, `/docx`, `/pptx`, or `/xlsx`
- [ ] For parallel work: Create an agent team or use `/pm:epic-start`
- [ ] For memory: "Remember this" / `/claude-mem:mem-search`
- [ ] End of day: `/pm:standup` for summary
- [ ] Before merge: `/testing:run` + `verification-before-completion`

---

*This guide covers your complete Claude Code setup as of February 2026. Run `npx skills update` periodically to keep skills current.*
