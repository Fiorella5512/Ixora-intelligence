import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  BookmarkSimple,
  Briefcase,
  Broadcast,
  Buildings,
  ChatText,
  Compass,
  GearSix,
  List,
  PencilSimpleLine,
  Scales,
  SignIn,
  X,
} from '@phosphor-icons/react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type {
  AppNotification,
  ApplicationStage,
  ContentDraft,
  CrossDomainBrief,
  FioStructuredReply,
  ModuleKey,
  NavSection,
  NotificationPrefs,
  OpportunityRecord,
  SavedInsight,
  UserPreferences,
} from './types';
import { DEFAULT_PREFERENCES, SAMPLE_CONCEPT_BRIEF } from './data/referenceData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IxoraBrand } from './components/IxoraBrand';
import { OnboardingPanel } from './components/OnboardingPanel';
import { OverviewView } from './components/OverviewView';
import { SocialIntelligenceView } from './components/SocialIntelligenceView';
import { OpportunityIntelligenceView } from './components/OpportunityIntelligenceView';
import { BusinessIntelligenceView } from './components/BusinessIntelligenceView';
import { LegalIntelligenceView } from './components/LegalIntelligenceView';
import { ContentStudioView } from './components/ContentStudioView';
import { FioAssistantPanel } from './components/FioDrawer';
import { SavedInsightsView } from './components/SavedInsightsView';
import { NotificationsView } from './components/NotificationsView';
import { SettingsView } from './components/SettingsView';

type NavItem = {
  id: NavSection;
  label: string;
  icon: typeof Compass;
};

const INTELLIGENCE_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'social', label: 'Social Intelligence', icon: Broadcast },
  { id: 'opportunity', label: 'Opportunity Intelligence', icon: Briefcase },
  { id: 'business', label: 'Business Intelligence', icon: Buildings },
  { id: 'legal', label: 'Legal Intelligence', icon: Scales },
];

const WORKSPACE_NAV: NavItem[] = [
  { id: 'assistant', label: 'Research Assistant', icon: ChatText },
  { id: 'studio', label: 'Content Studio', icon: PencilSimpleLine },
  { id: 'saved', label: 'Saved Insights', icon: BookmarkSimple },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

const SETTINGS_NAV: NavItem = { id: 'settings', label: 'Settings', icon: GearSix };

const NAV_ITEMS: NavItem[] = [...INTELLIGENCE_NAV, ...WORKSPACE_NAV, SETTINGS_NAV];

const LOCAL_PREFS_KEY = 'ixora_prefs_v1';
const LOCAL_SAVED_KEY = 'ixora_saved_v1';
const LOCAL_OPPS_KEY = 'ixora_opps_v1';
const LOCAL_DRAFTS_KEY = 'ixora_drafts_v1';
const LOCAL_RECENT_TOPICS_KEY = 'ixora_recent_topics_v1';
const LOCAL_ACTIVE_BRIEF_KEY = 'ixora_active_brief_v1';
const LOCAL_FIO_HISTORY_KEY = 'ixora_fio_history_v1';
const LOCAL_DISMISSED_NOTIFS_KEY = 'ixora_dismissed_notifs_v1';

const VALID_SECTIONS = new Set<NavSection>(NAV_ITEMS.map((n) => n.id));

function parseSectionFromHash(): NavSection {
  if (typeof window === 'undefined') return 'overview';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return VALID_SECTIONS.has(raw as NavSection) ? (raw as NavSection) : 'overview';
}

function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage failures
  }
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function cleanStringList(items: string[], maxItems: number): string[] {
  return items
    .map((s) => s.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sectionToModule(section: NavSection): ModuleKey {
  if (section === 'social') return 'social';
  if (section === 'opportunity') return 'opportunity';
  if (section === 'business') return 'business';
  if (section === 'legal') return 'legal';
  if (section === 'studio') return 'content';
  if (section === 'assistant') return 'fio';
  return 'research';
}

function IxoraApp() {
  const [section, setSection] = useState<NavSection>(() => parseSectionFromHash());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [fioDrawerOpen, setFioDrawerOpen] = useState(false);
  const [fioContext, setFioContext] = useState('');
  const [fioPrompt, setFioPrompt] = useState('');
  const [fioOpenNonce, setFioOpenNonce] = useState(0);
  const [fioHistory, setFioHistory] = useState<FioStructuredReply[]>(() =>
    readLocal<FioStructuredReply[]>(LOCAL_FIO_HISTORY_KEY, [])
  );
  const [studioSeedIdea, setStudioSeedIdea] = useState('');
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const prevUidRef = useRef<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    readLocal<UserPreferences>(LOCAL_PREFS_KEY, DEFAULT_PREFERENCES)
  );
  const [activeBrief, setActiveBrief] = useState<CrossDomainBrief>(() =>
    readLocal<CrossDomainBrief>(LOCAL_ACTIVE_BRIEF_KEY, SAMPLE_CONCEPT_BRIEF)
  );
  const [recentTopics, setRecentTopics] = useState<string[]>(() =>
    readLocal<string[]>(LOCAL_RECENT_TOPICS_KEY, [])
  );
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !readLocal<boolean>('ixora_onboarded_v1', false)
  );
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(() =>
    readLocal<NotificationPrefs>('ixora_notif_prefs_v1', {
      opportunityDeadlines: true,
      researchBriefings: true,
      regulatoryUpdates: true,
    })
  );
  const [savedInsights, setSavedInsights] = useState<SavedInsight[]>(() =>
    readLocal<SavedInsight[]>(LOCAL_SAVED_KEY, [])
  );
  const [trackedOpportunities, setTrackedOpportunities] = useState<OpportunityRecord[]>(() =>
    readLocal<OpportunityRecord[]>(LOCAL_OPPS_KEY, [])
  );
  const [contentDrafts, setContentDrafts] = useState<ContentDraft[]>(() =>
    readLocal<ContentDraft[]>(LOCAL_DRAFTS_KEY, [])
  );
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>(() =>
    readLocal<string[]>(LOCAL_DISMISSED_NOTIFS_KEY, [])
  );

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3200);
  }

  function resetWorkspaceForSignOut() {
    setPreferences(DEFAULT_PREFERENCES);
    setSavedInsights([]);
    setTrackedOpportunities([]);
    setContentDrafts([]);
    setFioHistory([]);
    setRecentTopics([]);
    setActiveBrief(SAMPLE_CONCEPT_BRIEF);
    setDismissedNotificationIds([]);
    removeLocal(LOCAL_PREFS_KEY);
    removeLocal(LOCAL_SAVED_KEY);
    removeLocal(LOCAL_OPPS_KEY);
    removeLocal(LOCAL_DRAFTS_KEY);
    removeLocal(LOCAL_RECENT_TOPICS_KEY);
    removeLocal(LOCAL_ACTIVE_BRIEF_KEY);
    removeLocal(LOCAL_FIO_HISTORY_KEY);
    removeLocal(LOCAL_DISMISSED_NOTIFS_KEY);
  }

  // Cleanup pending toast timer on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync URL hash with active section for Browser Back/Forward and reloads
  useEffect(() => {
    function onHashChange() {
      setSection(parseSectionFromHash());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Close drawers on Escape key
  useEffect(() => {
    if (!fioDrawerOpen && !mobileMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (fioDrawerOpen) setFioDrawerOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fioDrawerOpen, mobileMenuOpen]);

  // Subscribe to auth state and clear previous user's data on sign-out
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      const previousUid = prevUidRef.current;
      prevUidRef.current = u?.uid ?? null;
      if (previousUid && !u) {
        resetWorkspaceForSignOut();
      }
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load persisted data from Firestore once signed in, preserving unsynced local items
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    let cancelled = false;

    async function loadCloudData() {
      let migratedCount = 0;

      // User profile
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (!cancelled && snap.exists()) {
          const data = snap.data() as Partial<UserPreferences>;
          setPreferences({
            displayName: data.displayName || user?.displayName || DEFAULT_PREFERENCES.displayName,
            role: data.role || DEFAULT_PREFERENCES.role,
            bioSummary: data.bioSummary || '',
            voiceSample: data.voiceSample || DEFAULT_PREFERENCES.voiceSample,
            interests: Array.isArray(data.interests) ? data.interests : DEFAULT_PREFERENCES.interests,
            priorityModules: Array.isArray(data.priorityModules)
              ? data.priorityModules
              : DEFAULT_PREFERENCES.priorityModules,
            jurisdictions: Array.isArray(data.jurisdictions)
              ? data.jurisdictions
              : DEFAULT_PREFERENCES.jurisdictions,
          });
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.GET, `users/${uid}`);
          } catch (safeErr) {
            showToast(safeErr instanceof Error ? safeErr.message : 'Could not load profile.');
          }
        }
      }

      // Saved insights (migrate unsynced local-* entries)
      try {
        const localSaved = readLocal<SavedInsight[]>(LOCAL_SAVED_KEY, []).filter((i) =>
          String(i.id || '').startsWith('local-')
        );
        const migratedSaved: SavedInsight[] = [];
        for (const item of localSaved) {
          const docData: SavedInsight = {
            ownerId: uid,
            module: item.module,
            title: item.title.slice(0, 240),
            summary: item.summary.slice(0, 12000),
            jurisdiction: (item.jurisdiction || '').slice(0, 120),
            sourceUrl: (item.sourceUrl || '').slice(0, 600),
            sourceTitle: (item.sourceTitle || '').slice(0, 240),
            feedback: item.feedback || 'none',
            tags: cleanStringList(item.tags || [], 10),
          };
          const ref = await addDoc(collection(db, 'savedInsights'), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          migratedSaved.push({ ...docData, id: ref.id });
          migratedCount += 1;
        }
        if (localSaved.length > 0) writeLocal(LOCAL_SAVED_KEY, []);

        const q = query(collection(db, 'savedInsights'), where('ownerId', '==', uid), limit(50));
        const res = await getDocs(q);
        const cloudSaved = res.docs.map((d) => ({ id: d.id, ...(d.data() as SavedInsight) }));
        if (!cancelled) {
          const seen = new Set(cloudSaved.map((s) => s.id).filter((id): id is string => Boolean(id)));
          setSavedInsights([...migratedSaved.filter((s) => !s.id || !seen.has(s.id)), ...cloudSaved]);
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'savedInsights');
          } catch (safeErr) {
            showToast(safeErr instanceof Error ? safeErr.message : 'Could not load saved insights.');
          }
        }
      }

      // Tracked opportunities (migrate unsynced local-* entries)
      try {
        const localOpps = readLocal<OpportunityRecord[]>(LOCAL_OPPS_KEY, []).filter((o) =>
          String(o.id || '').startsWith('local-')
        );
        const migratedOpps: OpportunityRecord[] = [];
        for (const opp of localOpps) {
          const docData: OpportunityRecord = {
            ownerId: uid,
            title: opp.title.slice(0, 200),
            organisation: opp.organisation.slice(0, 200),
            category: opp.category,
            location: (opp.location || 'Not specified').slice(0, 140),
            workMode: opp.workMode || 'Not specified',
            eligibility: (opp.eligibility || '').slice(0, 1200),
            deadline: (opp.deadline || 'Not specified').slice(0, 120),
            applicationLink: (opp.applicationLink || '').slice(0, 600),
            source: (opp.source || 'User entry').slice(0, 240),
            dateVerified: (opp.dateVerified || new Date().toISOString().slice(0, 10)).slice(0, 80),
            stage: opp.stage || 'Saved',
            notes: (opp.notes || '').slice(0, 4000),
          };
          const ref = await addDoc(collection(db, 'opportunities'), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          migratedOpps.push({ ...docData, id: ref.id });
          migratedCount += 1;
        }
        if (localOpps.length > 0) writeLocal(LOCAL_OPPS_KEY, []);

        const q = query(collection(db, 'opportunities'), where('ownerId', '==', uid), limit(50));
        const res = await getDocs(q);
        const cloudOpps = res.docs.map((d) => ({ id: d.id, ...(d.data() as OpportunityRecord) }));
        if (!cancelled) {
          const seen = new Set(cloudOpps.map((o) => o.id).filter((id): id is string => Boolean(id)));
          setTrackedOpportunities([...migratedOpps.filter((o) => !o.id || !seen.has(o.id)), ...cloudOpps]);
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'opportunities');
          } catch (safeErr) {
            showToast(safeErr instanceof Error ? safeErr.message : 'Could not load tracked opportunities.');
          }
        }
      }

      // Content drafts (migrate unsynced local-* entries)
      try {
        const localDrafts = readLocal<ContentDraft[]>(LOCAL_DRAFTS_KEY, []).filter((d) =>
          String(d.id || '').startsWith('local-')
        );
        const migratedDrafts: ContentDraft[] = [];
        for (const draft of localDrafts) {
          const docData: ContentDraft = {
            ownerId: uid,
            kind: draft.kind,
            title: draft.title.slice(0, 200),
            rawIdea: (draft.rawIdea || '').slice(0, 4000),
            body: draft.body.slice(0, 16000),
            platform: draft.platform.slice(0, 80),
          };
          const ref = await addDoc(collection(db, 'contentDrafts'), {
            ...docData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          migratedDrafts.push({ ...docData, id: ref.id });
          migratedCount += 1;
        }
        if (localDrafts.length > 0) writeLocal(LOCAL_DRAFTS_KEY, []);

        const q = query(collection(db, 'contentDrafts'), where('ownerId', '==', uid), limit(50));
        const res = await getDocs(q);
        const cloudDrafts = res.docs.map((d) => ({ id: d.id, ...(d.data() as ContentDraft) }));
        if (!cancelled) {
          const seen = new Set(cloudDrafts.map((d) => d.id).filter((id): id is string => Boolean(id)));
          setContentDrafts([...migratedDrafts.filter((d) => !d.id || !seen.has(d.id)), ...cloudDrafts]);
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'contentDrafts');
          } catch (safeErr) {
            showToast(safeErr instanceof Error ? safeErr.message : 'Could not load drafts.');
          }
        }
      }

      if (!cancelled && migratedCount > 0) {
        showToast(`Synced ${migratedCount} local item${migratedCount === 1 ? '' : 's'} to your account.`);
      }
    }

    loadCloudData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Persist local cache when signed out (and always keep session workspace history locally)
  useEffect(() => {
    if (user) return;
    writeLocal(LOCAL_PREFS_KEY, preferences);
  }, [preferences, user]);

  useEffect(() => {
    if (user) return;
    writeLocal(LOCAL_SAVED_KEY, savedInsights);
  }, [savedInsights, user]);

  useEffect(() => {
    if (user) return;
    writeLocal(LOCAL_OPPS_KEY, trackedOpportunities);
  }, [trackedOpportunities, user]);

  useEffect(() => {
    if (user) return;
    writeLocal(LOCAL_DRAFTS_KEY, contentDrafts);
  }, [contentDrafts, user]);

  useEffect(() => {
    writeLocal(LOCAL_RECENT_TOPICS_KEY, recentTopics.slice(0, 12));
  }, [recentTopics]);

  useEffect(() => {
    writeLocal(LOCAL_ACTIVE_BRIEF_KEY, activeBrief);
  }, [activeBrief]);

  useEffect(() => {
    writeLocal(LOCAL_FIO_HISTORY_KEY, fioHistory.slice(0, 12));
  }, [fioHistory]);

  useEffect(() => {
    writeLocal(LOCAL_DISMISSED_NOTIFS_KEY, dismissedNotificationIds.slice(0, 100));
  }, [dismissedNotificationIds]);

  async function savePreferences(next: UserPreferences) {
    setPreferences(next);
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      const ref = doc(db, 'users', user.uid);
      const existing = await getDoc(ref);
      const payload = {
        uid: user.uid,
        displayName: next.displayName.slice(0, 120),
        role: next.role.slice(0, 140),
        bioSummary: next.bioSummary.slice(0, 4000),
        voiceSample: next.voiceSample.slice(0, 4000),
        interests: cleanStringList(next.interests, 20),
        priorityModules: cleanStringList(next.priorityModules, 7),
        jurisdictions: cleanStringList(next.jurisdictions, 12),
        createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleSaveInsight(input: {
    module: ModuleKey;
    title: string;
    summary: string;
    jurisdiction?: string;
    sourceUrl?: string;
    sourceTitle?: string;
    tags: string[];
  }) {
    const base: SavedInsight = {
      ownerId: user?.uid || 'local',
      module: input.module,
      title: input.title.slice(0, 240),
      summary: input.summary.slice(0, 12000),
      jurisdiction: (input.jurisdiction || '').slice(0, 120),
      sourceUrl: (input.sourceUrl || '').slice(0, 600),
      sourceTitle: (input.sourceTitle || '').slice(0, 240),
      feedback: 'none',
      tags: cleanStringList(input.tags, 10),
    };

    if (user) {
      try {
        const ref = await addDoc(collection(db, 'savedInsights'), {
          ...base,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSavedInsights((prev) => [{ ...base, id: ref.id }, ...prev]);
        showToast('Saved to your IXORA library.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, 'savedInsights');
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not save insight.');
        }
      }
    } else {
      setSavedInsights((prev) => [{ ...base, id: `local-${Date.now()}` }, ...prev]);
      showToast('Saved locally. Sign in to sync across devices.');
    }
  }

  async function handleInsightFeedback(
    insight: SavedInsight,
    feedback: 'helpful' | 'not_relevant'
  ) {
    setSavedInsights((prev) =>
      prev.map((i) => (i.id === insight.id ? { ...i, feedback } : i))
    );
    if (user && insight.id && !insight.id.startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'savedInsights', insight.id), {
          feedback,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `savedInsights/${insight.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not update feedback.');
        }
        return;
      }
    }
    showToast(feedback === 'helpful' ? 'Marked helpful.' : 'Marked not relevant.');
  }

  async function handleDeleteInsight(insight: SavedInsight) {
    setSavedInsights((prev) => prev.filter((i) => i.id !== insight.id));
    if (user && insight.id && !insight.id.startsWith('local-')) {
      try {
        await deleteDoc(doc(db, 'savedInsights', insight.id));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `savedInsights/${insight.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not delete insight.');
        }
      }
    }
  }

  async function handleSaveTrackedOpp(opp: OpportunityRecord) {
    const payload: OpportunityRecord = {
      title: opp.title.slice(0, 200),
      organisation: opp.organisation.slice(0, 200),
      category: opp.category,
      location: (opp.location || 'Not specified').slice(0, 140),
      workMode: opp.workMode || 'Not specified',
      eligibility: (opp.eligibility || '').slice(0, 1200),
      deadline: (opp.deadline || 'Not specified').slice(0, 120),
      applicationLink: (opp.applicationLink || '').slice(0, 600),
      source: (opp.source || 'User entry').slice(0, 240),
      dateVerified: (opp.dateVerified || new Date().toISOString().slice(0, 10)).slice(0, 80),
      stage: opp.stage || 'Saved',
      notes: (opp.notes || '').slice(0, 4000),
      ownerId: user?.uid || 'local',
    };

    if (user) {
      try {
        const ref = await addDoc(collection(db, 'opportunities'), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setTrackedOpportunities((prev) => [{ ...payload, id: ref.id }, ...prev]);
        showToast('Added to Application Tracker.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, 'opportunities');
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not track opportunity.');
        }
      }
    } else {
      setTrackedOpportunities((prev) => [{ ...payload, id: `local-${Date.now()}` }, ...prev]);
      showToast('Tracked locally. Sign in to sync.');
    }
  }

  async function handleUpdateOppStage(opp: OpportunityRecord, stage: ApplicationStage) {
    setTrackedOpportunities((prev) =>
      prev.map((o) => (o.id === opp.id ? { ...o, stage } : o))
    );
    if (user && opp.id && !opp.id.startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'opportunities', opp.id), {
          stage,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `opportunities/${opp.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not update stage.');
        }
      }
    }
  }

  async function handleUpdateOppNotes(opp: OpportunityRecord, notes: string) {
    const trimmed = notes.slice(0, 4000);
    setTrackedOpportunities((prev) =>
      prev.map((o) => (o.id === opp.id ? { ...o, notes: trimmed } : o))
    );
    if (user && opp.id && !opp.id.startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'opportunities', opp.id), {
          notes: trimmed,
          updatedAt: serverTimestamp(),
        });
        showToast('Opportunity notes saved.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `opportunities/${opp.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not save notes.');
        }
      }
    } else {
      showToast('Notes saved locally.');
    }
  }

  async function handleDeleteOpp(opp: OpportunityRecord) {
    setTrackedOpportunities((prev) => prev.filter((o) => o.id !== opp.id));
    if (user && opp.id && !opp.id.startsWith('local-')) {
      try {
        await deleteDoc(doc(db, 'opportunities', opp.id));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `opportunities/${opp.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not remove opportunity.');
        }
      }
    }
  }

  async function handleSaveDraft(
    draft: Omit<ContentDraft, 'ownerId' | 'createdAt' | 'updatedAt'>
  ) {
    const base: ContentDraft = {
      ownerId: user?.uid || 'local',
      kind: draft.kind,
      title: draft.title.slice(0, 200),
      rawIdea: (draft.rawIdea || '').slice(0, 4000),
      body: draft.body.slice(0, 16000),
      platform: draft.platform.slice(0, 80),
    };
    if (user) {
      try {
        const ref = await addDoc(collection(db, 'contentDrafts'), {
          ...base,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setContentDrafts((prev) => [{ ...base, id: ref.id }, ...prev]);
        showToast('Draft saved to Content Studio.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, 'contentDrafts');
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not save draft.');
        }
      }
    } else {
      setContentDrafts((prev) => [{ ...base, id: `local-${Date.now()}` }, ...prev]);
      showToast('Draft saved locally.');
    }
  }

  async function handleDeleteDraft(draft: ContentDraft) {
    setContentDrafts((prev) => prev.filter((d) => d.id !== draft.id));
    if (user && draft.id && !draft.id.startsWith('local-')) {
      try {
        await deleteDoc(doc(db, 'contentDrafts', draft.id));
        showToast('Draft removed.');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, `contentDrafts/${draft.id}`);
        } catch (safeErr) {
          showToast(safeErr instanceof Error ? safeErr.message : 'Could not delete draft.');
        }
      }
    } else {
      showToast('Draft removed.');
    }
  }

  function openFioWithContext(context: string, prompt: string) {
    setFioContext(context);
    setFioPrompt(prompt);
    setFioOpenNonce((n) => n + 1);
    setFioDrawerOpen(true);
  }

  function navigateTo(next: NavSection) {
    setSection(next);
    setMobileMenuOpen(false);
    const targetHash = `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleGoogleSignIn() {
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      showToast('Could not complete Google sign-in. Please try again.');
    }
  }

  // Honest notifications derived strictly from real workspace state
  const notifications = useMemo<AppNotification[]>(() => {
    const items: AppNotification[] = [];
    if (!user) {
      items.push({
        id: 'sync-prompt',
        title: 'Sign in to sync your IXORA library',
        detail: 'Connect your Google account in Settings so saved insights, tracked applications, and drafts persist across devices.',
        dateLabel: 'Account',
        actionSection: 'settings',
        read: false,
      });
    }
    if (!preferences.bioSummary.trim()) {
      items.push({
        id: 'bio-prompt',
        title: 'Add your background summary',
        detail: 'Provide your background in Settings to sharpen Opportunity Fit Analysis and LinkedIn Profile Review.',
        dateLabel: 'Profile',
        actionSection: 'settings',
        read: false,
      });
    }
    trackedOpportunities.forEach((opp) => {
      if (opp.stage !== 'Archived' && opp.deadline && !opp.deadline.toLowerCase().includes('not specified')) {
        items.push({
          id: `dl-${opp.id ?? opp.title}`,
          title: `Tracked deadline: ${opp.title}`,
          detail: `${opp.organisation} · Current stage: ${opp.stage} · Deadline listed: ${opp.deadline}`,
          dateLabel: 'Opportunity Tracker',
          actionSection: 'opportunity',
          read: false,
        });
      }
    });
    if (savedInsights.length > 0) {
      items.push({
        id: 'saved-summary',
        title: `${savedInsights.length} saved intelligence item${savedInsights.length === 1 ? '' : 's'}`,
        detail: 'Mark items helpful or not relevant in Saved Insights to sharpen future briefings.',
        dateLabel: 'Library',
        actionSection: 'saved',
        read: true,
      });
    }
    return items;
  }, [user, preferences.bioSummary, trackedOpportunities, savedInsights.length]);

  const filteredNotifications = useMemo(
    () =>
      notifications.filter((n) => {
        if (n.id.startsWith('dl-')) return notificationPrefs.opportunityDeadlines;
        if (n.id === 'bio-prompt' || n.id === 'sync-prompt') return notificationPrefs.researchBriefings;
        if (n.id === 'saved-summary') return notificationPrefs.regulatoryUpdates;
        return true;
      }),
    [notifications, notificationPrefs]
  );

  const visibleNotifications = useMemo(
    () => filteredNotifications.filter((n) => !dismissedNotificationIds.includes(n.id)),
    [filteredNotifications, dismissedNotificationIds]
  );

  const dismissedCount = filteredNotifications.length - visibleNotifications.length;

  const fioWorkspaceContext = useMemo(() => {
    const parts: string[] = [
      `Interests: ${preferences.interests.join(', ') || 'General'}.`,
      `Jurisdictions: ${preferences.jurisdictions.join(', ') || 'Global'}.`,
      `Tracked opportunities: ${trackedOpportunities.length}.`,
      `Saved insights: ${savedInsights.length}.`,
    ];
    if (savedInsights.length > 0) {
      const topSaved = savedInsights
        .slice(0, 5)
        .map((s) => `- [${s.module}] ${s.title}: ${s.summary.slice(0, 220)}`)
        .join('\n');
      parts.push(`Recent saved insights:\n${topSaved}`);
    }
    if (trackedOpportunities.length > 0) {
      const topOpps = trackedOpportunities
        .slice(0, 5)
        .map((o) => `- ${o.title} at ${o.organisation} (${o.stage}, due ${o.deadline})`)
        .join('\n');
      parts.push(`Recent tracked opportunities:\n${topOpps}`);
    }
    return parts.join('\n').slice(0, 5800);
  }, [preferences.interests, preferences.jurisdictions, savedInsights, trackedOpportunities]);

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#111827] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[252px] lg:shrink-0 bg-[#0D1B2A] text-[#FAF8F3] sticky top-0 h-screen">
        <div className="px-6 py-6">
          <button
            type="button"
            onClick={() => navigateTo('overview')}
            className="text-left"
          >
            <IxoraBrand tone="light" showTagline />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 space-y-6">
          <div>
            <p className="px-3.5 mb-1.5 text-[11px] font-medium tracking-[0.04em] text-[#8FA1B3]">
              Intelligence
            </p>
            <div className="space-y-0.5">
              {INTELLIGENCE_NAV.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium transition-colors text-left whitespace-nowrap border-l-2 ${
                      active
                        ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                        : 'border-transparent text-[#B5C1CF] hover:text-[#FAF8F3] hover:bg-[#162B42]/50'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4B06A]' : ''}`}
                      weight="regular"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="px-3.5 mb-1.5 text-[11px] font-medium tracking-[0.04em] text-[#8FA1B3]">
              Workspace
            </p>
            <div className="space-y-0.5">
              {WORKSPACE_NAV.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium transition-colors text-left whitespace-nowrap border-l-2 ${
                      active
                        ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                        : 'border-transparent text-[#B5C1CF] hover:text-[#FAF8F3] hover:bg-[#162B42]/50'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4B06A]' : ''}`}
                      weight="regular"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="px-3 pb-4 pt-3 border-t border-[#1E3A58]/70 space-y-2">
          <button
            type="button"
            onClick={() => navigateTo(SETTINGS_NAV.id)}
            aria-current={section === SETTINGS_NAV.id ? 'page' : undefined}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium transition-colors text-left whitespace-nowrap border-l-2 ${
              section === SETTINGS_NAV.id
                ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                : 'border-transparent text-[#B5C1CF] hover:text-[#FAF8F3] hover:bg-[#162B42]/50'
            }`}
          >
            <GearSix
              className={`w-4 h-4 shrink-0 ${section === SETTINGS_NAV.id ? 'text-[#D4B06A]' : ''}`}
              weight="regular"
              aria-hidden="true"
            />
            <span>{SETTINGS_NAV.label}</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => navigateTo('settings')}
              className="w-full text-left px-3.5 py-2.5 min-h-[44px] bg-[#162B42]/70 text-xs font-medium text-[#FAF8F3] hover:bg-[#1E3A58] transition-colors truncate"
            >
              {user.displayName || user.email}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-xs font-medium hover:bg-[#F3EDE0] transition-colors whitespace-nowrap"
            >
              <SignIn className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D1B2A]/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            className="relative w-72 max-w-[82vw] bg-[#0D1B2A] text-[#FAF8F3] h-full flex flex-col border-r border-[#1E3A58]"
          >
            <div className="flex items-center justify-between px-5 py-4">
              <IxoraBrand tone="light" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#FAF8F3]"
              >
                <X className="w-5 h-5" weight="regular" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 overflow-y-auto px-3 space-y-5">
              <div>
                <p className="px-3.5 mb-1.5 text-[11px] font-medium tracking-[0.04em] text-[#8FA1B3]">
                  Intelligence
                </p>
                <div className="space-y-0.5">
                  {INTELLIGENCE_NAV.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium text-left border-l-2 ${
                          active
                            ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                            : 'border-transparent text-[#B5C1CF]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4B06A]' : ''}`}
                          weight="regular"
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="px-3.5 mb-1.5 text-[11px] font-medium tracking-[0.04em] text-[#8FA1B3]">
                  Workspace
                </p>
                <div className="space-y-0.5">
                  {WORKSPACE_NAV.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium text-left border-l-2 ${
                          active
                            ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                            : 'border-transparent text-[#B5C1CF]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4B06A]' : ''}`}
                          weight="regular"
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </nav>
            <div className="px-3 pb-4 pt-3 border-t border-[#1E3A58]/70 space-y-2">
              <button
                type="button"
                onClick={() => navigateTo(SETTINGS_NAV.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] text-sm font-medium text-left border-l-2 ${
                  section === SETTINGS_NAV.id
                    ? 'bg-[#162B42]/85 text-[#FAF8F3] border-[#D4B06A]'
                    : 'border-transparent text-[#B5C1CF]'
                }`}
              >
                <GearSix
                  className={`w-4 h-4 shrink-0 ${section === SETTINGS_NAV.id ? 'text-[#D4B06A]' : ''}`}
                  weight="regular"
                  aria-hidden="true"
                />
                <span>{SETTINGS_NAV.label}</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className="w-full text-left px-3.5 py-2.5 min-h-[44px] bg-[#162B42]/70 text-xs font-medium text-[#FAF8F3] hover:bg-[#1E3A58] transition-colors truncate"
                >
                  {user.displayName || user.email}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleGoogleSignIn();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] bg-[#FAF8F3] text-[#0D1B2A] text-xs font-medium hover:bg-[#F3EDE0] transition-colors whitespace-nowrap"
                >
                  <SignIn className="w-3.5 h-3.5 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                  Sign in with Google
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract (single row, compact, mobile <= 15% height) */}
        <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E5E7EB] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#0D1B2A]"
            >
              <List className="w-5 h-5" weight="regular" />
            </button>
            <span className="lg:hidden">
              <IxoraBrand tone="dark" />
            </span>
            <span className="hidden lg:inline text-sm font-medium text-[#475569] truncate">
              IXORA / <span className="text-[#0D1B2A]">{currentNavLabel}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFioDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] transition-colors whitespace-nowrap shrink-0"
          >
            <ChatText className="w-4 h-4 text-[#D4B06A]" weight="regular" aria-hidden="true" />
            Ask FIO
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
          {showOnboarding && section === 'overview' && (
            <OnboardingPanel
              preferences={preferences}
              onComplete={async (next) => {
                try {
                  await savePreferences(next);
                  writeLocal('ixora_onboarded_v1', true);
                  setShowOnboarding(false);
                  showToast('Workspace personalised.');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Could not save preferences.');
                }
              }}
              onDismiss={() => {
                localStorage.setItem('ixora_onboarded_v1', 'true');
                setShowOnboarding(false);
              }}
            />
          )}

          {section === 'overview' && (
            <OverviewView
              preferences={preferences}
              activeBrief={activeBrief}
              onBriefUpdate={(b) => {
                setActiveBrief(b);
                setRecentTopics((prev) =>
                  [b.topic, ...prev.filter((t) => t !== b.topic)].slice(0, 6)
                );
              }}
              onNavigate={navigateTo}
              onAskFio={openFioWithContext}
              onSaveBrief={(b) =>
                handleSaveInsight({
                  module: 'research',
                  title: b.topic,
                  summary: b.overview,
                  sourceUrl: b.sources[0]?.url,
                  sourceTitle: b.sources[0]?.title,
                  tags: ['Cross-domain', 'Research map'],
                })
              }
              savedInsights={savedInsights}
              trackedOpportunities={trackedOpportunities}
              recentTopics={recentTopics}
            />
          )}

          {section === 'social' && (
            <SocialIntelligenceView
              preferences={preferences}
              onSaveInsight={handleSaveInsight}
              onSendToStudio={(idea) => {
                setStudioSeedIdea(idea);
                navigateTo('studio');
              }}
              onAskFio={openFioWithContext}
            />
          )}

          {section === 'opportunity' && (
            <OpportunityIntelligenceView
              preferences={preferences}
              trackedOpportunities={trackedOpportunities}
              onSaveTracked={handleSaveTrackedOpp}
              onUpdateStage={handleUpdateOppStage}
              onUpdateNotes={handleUpdateOppNotes}
              onDeleteTracked={handleDeleteOpp}
            />
          )}

          {section === 'business' && (
            <BusinessIntelligenceView
              onSaveInsight={handleSaveInsight}
              onAskFio={openFioWithContext}
            />
          )}

          {section === 'legal' && (
            <LegalIntelligenceView
              preferences={preferences}
              onSaveInsight={handleSaveInsight}
              onAskFio={openFioWithContext}
            />
          )}

          {section === 'assistant' && (
            <FioAssistantPanel
              activeModule={sectionToModule(section)}
              interests={preferences.interests}
              contextText={fioWorkspaceContext}
              onSaveInsight={handleSaveInsight}
              history={fioHistory}
              onAddReply={(r) => setFioHistory((prev) => [r, ...prev].slice(0, 12))}
              onClearHistory={() => setFioHistory([])}
            />
          )}

          {section === 'studio' && (
            <ContentStudioView
              preferences={preferences}
              initialIdea={studioSeedIdea}
              drafts={contentDrafts}
              onSaveDraft={handleSaveDraft}
              onDeleteDraft={handleDeleteDraft}
            />
          )}

          {section === 'saved' && (
            <SavedInsightsView
              insights={savedInsights}
              recentTopics={recentTopics}
              onFeedback={handleInsightFeedback}
              onDelete={handleDeleteInsight}
              onAskFio={openFioWithContext}
            />
          )}

          {section === 'notifications' && (
            <NotificationsView
              notifications={visibleNotifications}
              dismissedCount={dismissedCount}
              onDismiss={(id) =>
                setDismissedNotificationIds((prev) =>
                  prev.includes(id) ? prev : [...prev, id]
                )
              }
              onRestoreAll={() => setDismissedNotificationIds([])}
              onNavigate={navigateTo}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              user={user}
              preferences={preferences}
              notificationPrefs={notificationPrefs}
              onSaveNotificationPrefs={(next) => {
                setNotificationPrefs(next);
                writeLocal('ixora_notif_prefs_v1', next);
              }}
              onOpenOnboarding={() => {
                setShowOnboarding(true);
                navigateTo('overview');
              }}
              onSavePreferences={savePreferences}
              onSignIn={handleGoogleSignIn}
              onSignOut={async () => {
                try {
                  await signOutUser();
                  showToast('Signed out.');
                } catch {
                  showToast('Could not sign out. Please try again.');
                }
              }}
            />
          )}
        </main>

        <footer className="px-4 sm:px-8 py-8 mt-8 border-t border-[#E5E7EB] text-xs text-[#475569] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>
            IXORA — Your Intelligence. Your Visibility. Your Opportunities.
          </span>
          <span>
            Educational and research information only. Not legal or financial advice.
          </span>
        </footer>
      </div>

      {/* Global FIO Slide-Over Drawer */}
      {fioDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0D1B2A]/45"
            onClick={() => setFioDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="FIO Research Assistant"
            className="relative w-full max-w-xl bg-[#FAF8F3] h-full border-l border-[#D5D9DF] flex flex-col"
          >
            <FioAssistantPanel
              key={`${fioOpenNonce}-${fioPrompt}-${fioContext.length}`}
              activeModule={sectionToModule(section)}
              initialPrompt={fioPrompt}
              contextText={fioContext}
              interests={preferences.interests}
              onSaveInsight={handleSaveInsight}
              history={fioHistory}
              onAddReply={(r) => setFioHistory((prev) => [r, ...prev].slice(0, 12))}
              onClearHistory={() => setFioHistory([])}
              isDrawer
              onClose={() => setFioDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Subtle confirmation toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#0D1B2A] text-[#FAF8F3] border border-[#1E3A58] px-5 py-3 text-sm font-medium"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <IxoraApp />
    </ErrorBoundary>
  );
}
