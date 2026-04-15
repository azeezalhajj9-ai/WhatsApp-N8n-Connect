# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### WhatsApp Manager (Mobile App)
- **Path**: `artifacts/whatsapp-manager/`
- **Type**: Expo (React Native)
- **Purpose**: Mobile app to manage WhatsApp instances via Evolution API and n8n workflows

#### Features:
- **Instances Tab**: Add WhatsApp instances, scan QR code to connect, view connection status, disconnect/remove instances
- **Workflows Tab**: Browse built-in workflow templates (Group Moderation, Auto Reply, Broadcast Scheduler, CRM Integration, AI Assistant, Lead Capture), filter by category, toggle on/off
- **Workflow Detail**: Link workflows to WhatsApp instances, configure settings, set n8n webhook URL, trigger workflows
- **Settings Tab**: Configure Evolution API URL + key, n8n URL + API key, test connections

#### Key Files:
- `context/AppContext.tsx` — Global state (instances, workflows, settings) with AsyncStorage persistence
- `components/QRModal.tsx` — QR code scanner modal with status polling
- `components/InstanceCard.tsx` — WhatsApp instance card
- `components/WorkflowCard.tsx` — n8n workflow card with toggle
- `components/StatusBadge.tsx` — Connection status indicator
- `app/(tabs)/index.tsx` — WhatsApp instances management screen
- `app/(tabs)/workflows.tsx` — Workflows list screen
- `app/(tabs)/settings.tsx` — API configuration screen
- `app/workflow/[id].tsx` — Workflow detail & configuration screen
