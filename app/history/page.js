import HistoryReader from './HistoryReader';
import course from './course.json';

export const metadata = {
  title: 'CLAS 104 Study Notes | Aditya Ajay',
  description: 'Greek and Roman mythology study notes across 12 modules, with free read-aloud narration and original reading links.',
};

export default function HistoryPage() {
  return <HistoryReader course={course} />;
}
