import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "qr_ready";
export type SyncState = "idle" | "loading" | "success" | "error";

export interface WhatsAppInstance {
  id: string;
  name: string;
  instanceKey: string;
  status: ConnectionStatus;
  phone?: string;
  profilePic?: string;
  lastConnected?: string;
  fromApi?: boolean;
}

export interface N8NWorkflow {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  active: boolean;
  instanceId?: string;
  webhookUrl?: string;
  settings?: Record<string, string | boolean | number>;
  fromN8n?: boolean;
}

export interface AppSettings {
  evolutionApiUrl: string;
  evolutionApiKey: string;
  n8nUrl: string;
  n8nApiKey: string;
}

export interface SyncStatus {
  evolution: SyncState;
  evolutionError?: string;
  evolutionCount?: number;
  n8n: SyncState;
  n8nError?: string;
  n8nCount?: number;
}

interface AppContextType {
  settings: AppSettings;
  updateSettings: (s: Partial<AppSettings>) => Promise<void>;
  instances: WhatsAppInstance[];
  addInstance: (instance: WhatsAppInstance) => void;
  updateInstance: (id: string, updates: Partial<WhatsAppInstance>) => void;
  removeInstance: (id: string) => void;
  workflows: N8NWorkflow[];
  addWorkflow: (w: N8NWorkflow) => void;
  updateWorkflow: (id: string, updates: Partial<N8NWorkflow>) => void;
  removeWorkflow: (id: string) => void;
  isLoading: boolean;
  syncStatus: SyncStatus;
  fetchEvolutionInstances: (url?: string, key?: string) => Promise<void>;
  fetchN8nWorkflows: (url?: string, key?: string) => Promise<void>;
}

const defaultSettings: AppSettings = {
  evolutionApiUrl: "",
  evolutionApiKey: "",
  n8nUrl: "",
  n8nApiKey: "",
};

const defaultSyncStatus: SyncStatus = {
  evolution: "idle",
  n8n: "idle",
};

const BUILTIN_WORKFLOW_IDS = new Set([
  "wf-group-mod",
  "wf-auto-reply",
  "wf-broadcast",
  "wf-crm-sync",
  "wf-ai-assistant",
  "wf-lead-capture",
]);

const defaultWorkflows: N8NWorkflow[] = [
  {
    id: "wf-group-mod",
    name: "Group Moderation",
    description: "Automatically moderate WhatsApp groups: remove spam, welcome new members, and enforce rules.",
    category: "Moderation",
    icon: "shield",
    active: false,
    settings: {
      welcomeMessage: "Welcome to the group!",
      antiSpam: true,
      maxLinks: 3,
      banOnSpam: false,
    },
  },
  {
    id: "wf-auto-reply",
    name: "Auto Reply Bot",
    description: "Set up automatic replies to common questions and keywords from contacts.",
    category: "Automation",
    icon: "message-square",
    active: false,
    settings: {
      greetingMessage: "Hello! How can I help you?",
      offlineMessage: "We are currently offline. We'll reply soon!",
      enableKeywords: true,
    },
  },
  {
    id: "wf-broadcast",
    name: "Broadcast Scheduler",
    description: "Schedule and send broadcast messages to multiple contacts or groups at once.",
    category: "Marketing",
    icon: "radio",
    active: false,
    settings: {
      timezone: "UTC",
      maxPerHour: 50,
      enableTracking: true,
    },
  },
  {
    id: "wf-crm-sync",
    name: "CRM Integration",
    description: "Sync WhatsApp conversations with your CRM. Auto-create contacts and log chats.",
    category: "Integration",
    icon: "users",
    active: false,
    settings: {
      syncContacts: true,
      syncMessages: true,
      createLeads: false,
    },
  },
  {
    id: "wf-ai-assistant",
    name: "AI Assistant",
    description: "Power your WhatsApp with AI. Answer questions, summarize messages, and assist users.",
    category: "AI",
    icon: "cpu",
    active: false,
    settings: {
      model: "gpt-4",
      systemPrompt: "You are a helpful assistant.",
      maxTokens: 500,
    },
  },
  {
    id: "wf-lead-capture",
    name: "Lead Capture",
    description: "Capture leads from WhatsApp conversations and send them to your sales pipeline.",
    category: "Marketing",
    icon: "target",
    active: false,
    settings: {
      capturePhone: true,
      captureName: true,
      sendNotification: true,
    },
  },
];

// Map Evolution API state to our ConnectionStatus
function mapEvolutionState(state: string): ConnectionStatus {
  switch (state) {
    case "open":
      return "connected";
    case "connecting":
      return "connecting";
    default:
      return "disconnected";
  }
}

// Guess a category from n8n workflow name/tags
function guessCategory(name: string, tags: string[]): string {
  const lc = name.toLowerCase() + " " + tags.join(" ").toLowerCase();
  if (lc.includes("group") || lc.includes("moder")) return "Moderation";
  if (lc.includes("ai") || lc.includes("gpt") || lc.includes("openai") || lc.includes("claude")) return "AI";
  if (lc.includes("crm") || lc.includes("hubspot") || lc.includes("salesforce")) return "Integration";
  if (lc.includes("broadcast") || lc.includes("campaign") || lc.includes("market")) return "Marketing";
  if (lc.includes("auto") || lc.includes("reply") || lc.includes("bot")) return "Automation";
  return "n8n";
}

function guessIcon(category: string): string {
  switch (category) {
    case "Moderation": return "shield";
    case "AI": return "cpu";
    case "Integration": return "users";
    case "Marketing": return "radio";
    case "Automation": return "message-square";
    default: return "git-branch";
  }
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [workflows, setWorkflows] = useState<N8NWorkflow[]>(defaultWorkflows);
  const [isLoading, setIsLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(defaultSyncStatus);

  // Load from AsyncStorage on mount
  useEffect(() => {
    const load = async () => {
      try {
        const [s, i, w] = await Promise.all([
          AsyncStorage.getItem("settings"),
          AsyncStorage.getItem("instances"),
          AsyncStorage.getItem("workflows"),
        ]);
        if (s) setSettings(JSON.parse(s));
        if (i) setInstances(JSON.parse(i));
        if (w) setWorkflows(JSON.parse(w));
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const updateSettings = useCallback(async (updates: Partial<AppSettings>) => {
    let next: AppSettings;
    setSettings((prev) => {
      next = { ...prev, ...updates };
      AsyncStorage.setItem("settings", JSON.stringify(next));
      return next;
    });
    // Return a small delay so state is flushed before callers use it
    await new Promise((r) => setTimeout(r, 50));
  }, []);

  // Fetch WhatsApp instances from Evolution API
  const fetchEvolutionInstances = useCallback(
    async (urlOverride?: string, keyOverride?: string) => {
      const url = (urlOverride ?? settings.evolutionApiUrl).replace(/\/$/, "");
      const key = keyOverride ?? settings.evolutionApiKey;
      if (!url || !key) return;

      setSyncStatus((p) => ({ ...p, evolution: "loading", evolutionError: undefined }));
      try {
        const res = await fetch(`${url}/instance/fetchInstances`, {
          headers: { apikey: key },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        // Evolution API returns an array of { instance: {...}, state: "open"|"close" }
        // or just an array of instance objects depending on the version
        const list: WhatsAppInstance[] = [];
        const raw = Array.isArray(data) ? data : data?.data ?? [];

        for (const item of raw) {
          // Support both response shapes
          const inst = item.instance ?? item;
          const state = item.state ?? item.connectionStatus ?? inst.status ?? "close";
          const name = inst.instanceName ?? inst.name ?? inst.id ?? "Unknown";
          const id = inst.instanceName ?? inst.id ?? String(Math.random());

          list.push({
            id,
            name,
            instanceKey: id,
            status: mapEvolutionState(String(state)),
            phone: inst.number ?? inst.phoneNumber ?? undefined,
            fromApi: true,
          });
        }

        // Merge: keep manually added (non-API) instances, replace API ones
        setInstances((prev) => {
          const manual = prev.filter((i) => !i.fromApi);
          const merged = [...manual, ...list];
          AsyncStorage.setItem("instances", JSON.stringify(merged));
          return merged;
        });

        setSyncStatus((p) => ({
          ...p,
          evolution: "success",
          evolutionCount: list.length,
          evolutionError: undefined,
        }));
      } catch (e: any) {
        setSyncStatus((p) => ({
          ...p,
          evolution: "error",
          evolutionError: e?.message ?? "Unknown error",
        }));
      }
    },
    [settings.evolutionApiUrl, settings.evolutionApiKey]
  );

  // Fetch workflows from n8n
  const fetchN8nWorkflows = useCallback(
    async (urlOverride?: string, keyOverride?: string) => {
      const url = (urlOverride ?? settings.n8nUrl).replace(/\/$/, "");
      const key = keyOverride ?? settings.n8nApiKey;
      if (!url || !key) return;

      setSyncStatus((p) => ({ ...p, n8n: "loading", n8nError: undefined }));
      try {
        const res = await fetch(`${url}/api/v1/workflows`, {
          headers: { "X-N8N-API-KEY": key },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        const raw = Array.isArray(data) ? data : data?.data ?? [];
        const n8nWorkflows: N8NWorkflow[] = raw.map((wf: any) => {
          const tags: string[] = (wf.tags ?? []).map((t: any) => t.name ?? String(t));
          const category = guessCategory(wf.name ?? "", tags);
          const icon = guessIcon(category);
          // Try to find a webhook trigger node URL
          let webhookUrl: string | undefined;
          const nodes: any[] = wf.nodes ?? [];
          const webhookNode = nodes.find(
            (n: any) =>
              n.type === "n8n-nodes-base.webhook" ||
              n.type === "n8n-nodes-base.webhookTrigger"
          );
          if (webhookNode?.parameters?.path) {
            webhookUrl = `${url}/webhook/${webhookNode.parameters.path}`;
          }
          return {
            id: `n8n-${wf.id}`,
            name: wf.name ?? "Untitled",
            description: (wf.description ?? tags.join(", ")) || "Imported from n8n",
            category,
            icon,
            active: wf.active ?? false,
            webhookUrl,
            fromN8n: true,
          } satisfies N8NWorkflow;
        });

        // Merge: keep built-ins and manually created, replace n8n-imported ones
        setWorkflows((prev) => {
          const nonN8n = prev.filter((w) => !w.fromN8n);
          const merged = [...nonN8n, ...n8nWorkflows];
          AsyncStorage.setItem("workflows", JSON.stringify(merged));
          return merged;
        });

        setSyncStatus((p) => ({
          ...p,
          n8n: "success",
          n8nCount: n8nWorkflows.length,
          n8nError: undefined,
        }));
      } catch (e: any) {
        setSyncStatus((p) => ({
          ...p,
          n8n: "error",
          n8nError: e?.message ?? "Unknown error",
        }));
      }
    },
    [settings.n8nUrl, settings.n8nApiKey]
  );

  const addInstance = useCallback((instance: WhatsAppInstance) => {
    setInstances((prev) => {
      const next = [...prev, instance];
      AsyncStorage.setItem("instances", JSON.stringify(next));
      return next;
    });
  }, []);

  const updateInstance = useCallback((id: string, updates: Partial<WhatsAppInstance>) => {
    setInstances((prev) => {
      const next = prev.map((i) => (i.id === id ? { ...i, ...updates } : i));
      AsyncStorage.setItem("instances", JSON.stringify(next));
      return next;
    });
  }, []);

  const removeInstance = useCallback((id: string) => {
    setInstances((prev) => {
      const next = prev.filter((i) => i.id !== id);
      AsyncStorage.setItem("instances", JSON.stringify(next));
      return next;
    });
  }, []);

  const addWorkflow = useCallback((w: N8NWorkflow) => {
    setWorkflows((prev) => {
      const next = [...prev, w];
      AsyncStorage.setItem("workflows", JSON.stringify(next));
      return next;
    });
  }, []);

  const updateWorkflow = useCallback((id: string, updates: Partial<N8NWorkflow>) => {
    setWorkflows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, ...updates } : w));
      AsyncStorage.setItem("workflows", JSON.stringify(next));
      return next;
    });
  }, []);

  const removeWorkflow = useCallback((id: string) => {
    setWorkflows((prev) => {
      const next = prev.filter((w) => w.id !== id);
      AsyncStorage.setItem("workflows", JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSettings,
        instances,
        addInstance,
        updateInstance,
        removeInstance,
        workflows,
        addWorkflow,
        updateWorkflow,
        removeWorkflow,
        isLoading,
        syncStatus,
        fetchEvolutionInstances,
        fetchN8nWorkflows,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
