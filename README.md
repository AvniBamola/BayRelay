<h1 align="center">BayRelay</h1>

<p align="center"><strong>Keep repairs moving when parts run short.</strong></p>
<p align="center">A service parts shortage resolver for dealership workshops.<br>Built by Team SheCodes for Tekion Women of Impact.</p>

<p align="center">
  <a href="#try-the-demo">Try the demo</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#api-reference">API reference</a>
</p>

![BayRelay's original workshop artwork showing a black sports car under red garage lighting](frontend/src/crimson-workshop.webp)

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-20232A?style=flat-square&amp;logo=react&amp;logoColor=61DAFB">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5039C4?style=flat-square&amp;logo=vite&amp;logoColor=white">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&amp;logo=python&amp;logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-007E75?style=flat-square&amp;logo=fastapi&amp;logoColor=white">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-165C7D?style=flat-square&amp;logo=sqlite&amp;logoColor=white">
  <img alt="Groq" src="https://img.shields.io/badge/Groq-C43E2C?style=flat-square">
</p>

## The 4:00 PM pickup

At Northside Motors, repair order **RO-1042** needs a **CP-210 coolant pump**. Bay 2 has one in stock, but it is reserved for **RO-1041**. The original supplier now expects to deliver tomorrow. The service advisor needs a compatible part, a workable slot with the technician and bay, and a revised estimate before the customer’s **4:00 PM** pickup.

BayRelay compares supplier quotes against the workshop schedule. When an approved courier runs late, it recalculates the options and routes the revised plan back to the advisor for approval.

| After the courier delay | Part arrival | Estimated ready | Delivery fee | Pickup impact |
| --- | --- | --- | ---: | --- |
| West Branch | Today, 2:00 PM | Today, 4:30 PM | ₹500 | 30 min late |
| **East Branch** | **Today, 1:00 PM** | **Today, 3:30 PM** | **₹900** | **30 min buffer** |
| North Branch | Today, 1:30 PM | Today, 4:00 PM | ₹700 | At pickup, zero buffer |
| South Branch | Today, 2:15 PM | Today, 4:45 PM | ₹650 | 45 min late |
| QuickSupply | Today, 10:00 AM | — | ₹300 | Incompatible part |
| Original supplier | Tomorrow, 9:00 AM | Tomorrow, 12:00 PM | ₹100 | 20 hr late |

In this simulated case, **₹400 more than the delayed West quote brings the estimated repair completion forward by an hour**. North offers a lower-cost on-time option with zero buffer. The advisor can see both trade-offs before approving.

## Try the demo

1. **Enter the workshop.** Choose **Service advisor**, click **Fill demo credentials**, and sign in. If a previous run is saved, use **Reset demo** in Recovery Studio.
2. **Find the shortage.** Open **Overview** and find RO-1042 in the repair queue. In **Parts & Suppliers**, compare the branch quotes and see why the on-hand pump is unavailable and QuickSupply’s CP-211 is incompatible.
3. **Approve West Branch.** In **Recovery Studio**, select West Branch and approve the initial plan. The pump arrives at noon and the repair is estimated ready at **3:00 PM**.
4. **Replan the repair.** Click **Simulate courier delay**. West’s ETA moves to **2:00 PM** and its old approval clears. Compare the revised timelines, then approve East Branch to restore a **30-minute pickup buffer**.
5. **Hand off the plan.** In **Approvals**, click **Mark delivery requested** to record the simulated handoff. In **Customer Updates**, load the template or generate an AI draft, review it, and copy it. Open **Activity** to see the disruption, reapproval, and delivery request.

The demo dashboard includes **seven repair orders, three initially at-risk pickups, and four partner branches**. The coolant pump case runs through the backend workflow. The cabin filter, alternator, and wheel speed sensor cases illustrate local stock, a revised pickup, and expedited delivery using sample data.

## Inside the workshop

| Screen | What to try |
| --- | --- |
| **Overview** | Filter the repair queue to orders that need recovery. Check free and reserved stock across Bay 2 and the branches. |
| **Parts & Suppliers** | Compare compatibility, delivery fees, and pickup impact. Use the on-time filter or extract facts from a sample supplier message. |
| **Recovery Studio** | Switch between the original booking and a proposed timeline to see where the part arrives and which work moves. |
| **Approvals & Customer Updates** | Review the approved workshop slot, record the delivery request, then preview and copy a customer message. |
| **Activity** | Trace the delay, compare pickup forecasts, and see the next action. |
| **Demo access, FAQs & Settings** | Try the Service advisor and Parts coordinator profiles. Search help topics or change the start page, density, and motion preferences. |

The console uses charcoal surfaces, crimson actions, mint for positive status, and amber for pickup risk. Status labels keep the meaning visible alongside the color.

![Charcoal workspace](https://img.shields.io/badge/Workspace-101013?style=flat-square)
![Crimson actions](https://img.shields.io/badge/Action-A40A20?style=flat-square)
![Mint on-track status](https://img.shields.io/badge/On%20track-A4F1C8?style=flat-square)
![Amber pickup risk](https://img.shields.io/badge/Pickup%20risk-FFD098?style=flat-square)

## How it works

```mermaid
flowchart TD
    A["Repair order and stock reservations"] --> B["Detect the shortage"]
    B --> C["Compare compatible quotes and schedule repairs"]
    C --> D["Advisor approves the plan"]
    D --> E["Record delivery request and prepare customer update"]
    D --> F["Courier ETA changes"]
    F --> C
```

- **Planning rules.** The Python planner matches part numbers and searches two days of workshop hours in 15-minute increments. It allows 30 minutes for receiving and two hours for the pump repair. It protects RO-1041’s fixed slot and avoids overlapping jobs that share the technician and bay. The UI ranks feasible plans by pickup lateness, estimated completion, then delivery fee. The approval endpoint rejects plans that miss the agreed pickup.
- **AI supplier-note reader.** Groq extracts the part number, quantity, arrival wording, fee, and a supporting quote from a supplier message. The advisor can confirm an eligible West Branch delay and apply it to the planner.
- **AI customer update.** Groq drafts the opening sentence. The backend appends the approved repair estimate and promised pickup time. The advisor reviews and copies the draft for manual sharing. The built-in template works without an API key.
- **State and approval.** SQLite records the active plan, the courier disruption, and the delivery request in `bayrelay.sqlite`. When a delay invalidates the saved plan, the workflow requires fresh approval before recording a request. The two sign-in profiles share the same seeded workshop. Profiles and preferences are stored in the browser. Supplier contact and customer messaging are manual in this prototype.

## Run locally

Use **Python 3.13** and **Node.js 22.12+** with npm. The commands below use macOS or Linux shells.

```bash
git clone --branch recovery-studio-redesign https://github.com/AvniBamola/BayRelay.git
cd BayRelay
```

**Terminal 1 · FastAPI**

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app:app --reload --port 8000
```

**Terminal 2 · React**

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open [the workshop at localhost:5173](http://localhost:5173). Vite forwards `/api` requests to FastAPI on port 8000.

<details>
<summary>Optional AI setup</summary>

In the repository root, create a local `.env` file containing `GROQ_API_KEY=your_key_here`. Stop the backend and restart it with the virtual environment active.

```bash
python -m uvicorn app:app --reload --port 8000 --env-file .env
```

The core demo can run without Groq. Use **Simulate courier delay** and **Use template** for the key-free walkthrough.

</details>

### Verify the setup

```bash
curl -fsS http://localhost:8000/api/shortages
npm --prefix frontend run build
```

The first command should report that **RO-1042** needs one **CP-210**. The second runs TypeScript and builds the frontend. To repeat the full workflow check, run the demo from a reset state and confirm that Activity shows the approved East Branch plan with a **3:30 PM** ready estimate and a recorded delivery request.

## API reference

Open [FastAPI’s interactive documentation](http://localhost:8000/docs) while the backend is running.

| Method and path | What it does |
| --- | --- |
| `GET /api/shortages` | Detect unmet part requirements after accounting for reservations. |
| `GET /api/recovery-options` | Compare supplier availability, costs, schedules, and pickup impact. |
| `GET /api/approval` · `POST /api/approval` | Read the saved plan or approve an eligible option. |
| `POST /api/demo/west-delay` · `POST /api/demo/reset` | Record West’s delay and invalidate the old approval, or clear demo state for a fresh run. |
| `GET /api/execution` · `POST /api/execution/delivery-request` | Read or record the request against the active approved plan. |
| `POST /api/ai/supplier-note` · `POST /api/customer-update/draft` | Extract quote details or draft a customer update. Both use the optional Groq key. |
| `GET /api/activity` | Read the recorded disruption, active approval, and delivery status. |

## Project map

| Path | Responsibility |
| --- | --- |
| [frontend/src/](frontend/src/) | React workshop console, supplier comparison, schedule, approvals, customer updates, activity, FAQs, and settings |
| [planner.py](planner.py) | Quote compatibility, shared bay and technician scheduling, and pickup impact |
| [shortage.py](shortage.py) | Stock reservation and shortages |
| [app.py](app.py) | FastAPI routes, SQLite state, approval, courier delay simulation, and delivery handoff |
| [supplier_ai.py](supplier_ai.py) | Structured extraction from supplier messages |

**Team SheCodes** · Avni Bamola and Manya
