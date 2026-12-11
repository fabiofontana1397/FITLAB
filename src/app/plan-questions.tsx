import OnboardingScreen from './onboarding';

/**
 * The questionnaire opened from Piani to add a plan (`?add=diet` or `?add=training`), after the plan's intro. Its own
 * route, as /onboarding sends a person who has already onboarded back home.
 */
export default function PlanQuestionsScreen() {
  return <OnboardingScreen />;
}
