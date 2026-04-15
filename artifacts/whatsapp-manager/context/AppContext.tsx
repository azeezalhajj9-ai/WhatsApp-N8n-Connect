import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "qr_ready";

export interface WhatsAppInstance {
  id: string;
  name: string;
  instanceKey: string;
  status: ConnectionStatus;
  phone?: string;
  profilePic?: string;
  lastConnected?: string;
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
}

export interface AppSettings {
  evolutionApiUrl: string;
  evolutionApiKey: string;
  n8nUrl: string;
  n8nApiKey: string;
}

interface AppContextType {
  settings: AppSettings;
  updateSettings: (s: Partial<AppSettings>) => void;
  instances: WhatsAppInstance[];
  addInstance: (instance: WhatsAppInstance) => void;
  updateInstance: (id: string, updates: Partial<WhatsAppInstance>) => void;
  removeInstance: (id: string) => void;
  workflows: N8NWorkflow[];
  addWorkflow: (w: N8NWorkflow) => void;
  updateWorkflow: (id: string, updates: Partial<N8NWorkflow>) => void;
  removeWorkflow: (id: string) => void;
  isLoading: boolean;
}

const defaultSettings: AppSettings = {
  evolutionApiUrl: "",
  evolutionApiKey: "",
  n8nUrl: "",
  n8nApiKey: "",
};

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

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [instances, setInstances] = useState<WhatsAppInstance[]>([]);
  const [workflows, setWorkflows] = useState<N8NWorkflow[]>(defaultWorkflows);
  const [isLoading, setIsLoading] = useState(true);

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
      } catch (e) {
        // ignore
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const updateSettings = useCallback(async (updates: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...updates };
      AsyncStorage.setItem("settings", JSON.stringify(next));
      return next;
    });
  }, []);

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
