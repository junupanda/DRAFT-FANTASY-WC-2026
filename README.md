# WC 2026 Fantasy Draft Challenge

A full-stack fantasy football game built for the FIFA World Cup 2026. Draft players, manage your squad across 8 rounds, and compete with friends in private mini-leagues.

Developed by Thakur Garg — github.com/junupanda

## Overview

WC2026 Fantasy Draft Challenge is a FPL-style draft fantasy game built around the FIFA World Cup 2026. It follows classic round-by-round mechanics with no live in-match interactions. Your squad locks before kickoff and stays locked until the round ends. Players are drafted into private mini-leagues so no two managers ever own the same player. A waiver wire system handles fair transfers between rounds.

## Features

- Private mini-leagues with a unique join code
- Draft system to pick your 15-man squad before the tournament
- Roster lock 90 minutes before the first match of each round
- Automatic substitutions when a starting player logs 0 minutes
- Two-phase waiver wire between rounds
- Captain and Vice-Captain with automatic multiplier fallback
- Live scores and player stats via API-Football
- Full squads for all 48 nations and 1300+ players

## Tech Stack

| Layer      | Technology              |
|------------|-------------------------|
| Frontend   | React 19 and Vite 8     |
| Database   | Firebase Firestore      |
| Auth       | Firebase Anonymous Auth |
| Hosting    | Firebase Hosting        |
| Match Data | API-Football v3         |

## How It Works

**Roster Lock**
Once the first match of a round kicks off all squads are completely locked. No substitutions or transfers are allowed mid-round. Your starting XI is final until the round ends.

**Automatic Substitutions**
If a starting player logs 0 minutes the app automatically brings on the highest priority bench player. The bench order is GK first then Sub 1, Sub 2, Sub 3. Formation rules are always respected with a minimum of 3 defenders, 2 midfielders, and 1 forward on the pitch. All substitutions are processed at the end of the round.

**Waiver Wire**
After each round ends the transfer market opens in two phases. In the Waiver Window managers submit blind claims for unowned players and the lowest ranked team wins ties. In the Free Agency Window which opens 24 hours before the next deadline all remaining unclaimed players are available first come first served.

**Captain and Vice-Captain**
Select a Captain and Vice-Captain before the lock deadline. The Captain scores double points. If the Captain plays 0 minutes the multiplier transfers automatically to the Vice-Captain.

## Round Schedule

| Round   | Stage                  | Deadline IST    |
|---------|------------------------|-----------------|
| Round 1 | Group Stage Matchday 1 | Jun 11 at 23:00 |
| Round 2 | Group Stage Matchday 2 | Jun 18 at 20:00 |
| Round 3 | Group Stage Matchday 3 | Jun 24 at 23:00 |
| Round 4 | Round of 32            | Jun 28 at 23:00 |
| Round 5 | Round of 16            | Jul 04 at 23:00 |
| Round 6 | Quarter-finals         | Jul 09 at 23:00 |
| Round 7 | Semi-finals            | Jul 14 at 23:00 |
| Round 8 | Final and 3rd Place    | Jul 18 at 23:00 |

## Getting Started

Clone the repository and install dependencies:

    git clone https://github.com/JUNU-PANDA/DRAFT-FANTASY-WC-2026.git
    cd DRAFT-FANTASY-WC-2026
    npm install

Create a .env file in the root:

    VITE_FIREBASE_API_KEY=your_key_here
    VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
    VITE_FIREBASE_PROJECT_ID=your_project_id
    VITE_FIREBASE_APP_ID=your_app_id

Run locally:

    npm run dev

Deploy:

    npm run build
    firebase deploy

## Data Source

Player rosters, fixtures, live scores, and stats are powered by API-Football v3 using League ID 1 for the FIFA World Cup and season 2026. Full squads for all 48 nations are also bundled locally as a fallback.

## License

MIT
