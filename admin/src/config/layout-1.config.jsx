import { Award, Brain, Compass, GraduationCap, LayoutGrid, Sparkles } from 'lucide-react';

// The navigation. Unlike a stock Metronic menu it is not all written down
// here: the quizzes come from the server (GET /overview), so a quiz added in
// server/src/config/quizzes.js shows up without a change to the panel.

const GROUP_ICONS = {
  general: Sparkles,
  ability: Brain,
  style: Compass,
  mindset: GraduationCap,
};

export const quizPath = (quizId) => `/quizzes/${quizId}`;

/**
 * Dashboard and certificates first, then the quizzes: the General quiz on its
 * own, the others under their group. `overview` is undefined until the server
 * has answered.
 */
export function buildSidebarMenu(overview) {
  const menu = [
    { title: 'Dashboard', icon: LayoutGrid, path: '/' },
    { title: 'Certificates', icon: Award, path: '/certificates' },
  ];
  if (!overview) return menu;

  menu.push({ heading: 'Quizzes' });
  for (const group of overview.groups) {
    const quizzes = overview.quizzes.filter((quiz) => quiz.group === group.id);
    const icon = GROUP_ICONS[group.id] ?? Sparkles;
    if (quizzes.length === 0) continue;

    if (group.id === 'general') {
      menu.push(...quizzes.map((quiz) => ({ title: quiz.title, icon, path: quizPath(quiz.id) })));
    } else {
      menu.push({
        title: group.title,
        icon,
        children: quizzes.map((quiz) => ({ title: quiz.title, path: quizPath(quiz.id) })),
      });
    }
  }
  return menu;
}
