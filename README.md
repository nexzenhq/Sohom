# Sohom

**Sohom** ("I am That") is an Android-first, low-bandwidth social enterprise platform built for dignity-first food surplus rescue and intentional donations in Bangladesh.

Instead of charity spectacles, Sohom uses a fast, privacy-safe map to help restaurants, venues, NGOs, and volunteers coordinate surplus food pickups quickly on 3G/4G connections.

## Key Features (MVP / Pilot)

- **Live Surplus Map:** Browse active food listings and verified drop zones with quick filters (_All_, _Expiring Soon_, _Sealed Meals_, _Verified NGO Drop_).
- **Dignity & Privacy-First UX:** Displays approximate neighborhood radius zones for sensitive locations rather than exposing exact personal pins.
- **Role-Based Food Sharing:** Dedicated flows for donors/restaurants posting surplus and volunteers/NGOs claiming pickups.
- **Low-Bandwidth Performance:** Lightweight UI, Lucide vector icons, and text-first fallback for slower mobile connections.
- **Authentication & Verification:** Account-based posting and claiming with profile photo support to keep handoffs accountable.

## Tech Stack

- **Framework:** [Expo](https://expo.dev/) & React Native
- **Language:** TypeScript
- **Icons:** Lucide React Native / Expo Vector Icons
- **Target Platform:** Android (pilot phase)

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/)
- [Expo Go](https://expo.dev/client) on an Android device (or an Android emulator)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/nexzenhq/Sohom.git
   cd Sohom
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Create your env file and fill in the values:
   ```bash
   cp .env.example .env
   ```
4. Start the dev server:
   ```bash
   bun run start
   ```

Add packages with `bunx expo install <package>` so versions stay compatible with the Expo SDK.
