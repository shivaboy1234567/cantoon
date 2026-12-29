/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { LearnerProvider, useLearner } from './context/LearnerContext.tsx';
import { AppShell } from './components/shell/AppShell.tsx';
import { OnboardingScreen } from './components/screens/OnboardingScreen.tsx';
import { HomeScreen } from './components/screens/HomeScreen.tsx';
import { LearnScreen } from './components/screens/LearnScreen.tsx';
import { PracticeScreen } from './components/screens/PracticeScreen.tsx';
import { PracticeSessionView } from './components/screens/PracticeSessionView.tsx';
import { ProjectsScreen } from './components/screens/ProjectsScreen.tsx';
import { ProfileScreen } from './components/screens/ProfileScreen.tsx';
import { LessonWorkspace } from './components/screens/LessonWorkspace.tsx';
import { ConceptGameArena } from './components/games/ConceptGameArena.tsx';
import { AuthScreen } from './components/screens/AuthScreen.tsx';
import { ErrorBoundary } from './components/shared/ErrorBoundary.tsx';

const CantoonRouter: React.FC = () => {
  const { route, setRoute } = useLearner();

  if (route.view === 'onboarding') {
    return <OnboardingScreen />;
  }

  if (route.view === 'auth') {
    return <AuthScreen returnTab={route.returnTab} initialMode={route.initialMode} />;
  }

  if (route.view === 'lesson') {
    return <LessonWorkspace lessonId={route.lessonId} returnTab={route.returnTab} />;
  }

  if (route.view === 'concept-game') {
    return <ConceptGameArena conceptId={route.conceptId} returnTab={route.returnTab} />;
  }

  if (route.view === 'practice-session') {
    return (
      <PracticeSessionView
        kind="practice"
        mode={route.mode}
        conceptId={route.conceptId}
        returnTab={route.returnTab}
      />
    );
  }

  if (route.view === 'placement') {
    return (
      <PracticeSessionView
        kind="placement"
        unitId={route.unitId}
        returnTab={route.returnTab}
      />
    );
  }

  return (
    <AppShell
      activeTab={route.tab}
      onSelectTab={(tab) => setRoute({ view: 'app', tab })}
    >
      {route.tab === 'home' && <HomeScreen />}
      {route.tab === 'learn' && <LearnScreen initialSubTab={route.learnSubTab ?? 'path'} />}
      {route.tab === 'practice' && <PracticeScreen />}
      {route.tab === 'projects' && <ProjectsScreen initialProjectId={route.selectedProjectId ?? null} />}
      {route.tab === 'profile' && <ProfileScreen />}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LearnerProvider>
        <CantoonRouter />
      </LearnerProvider>
    </ErrorBoundary>
  );
}
