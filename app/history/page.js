import HistoryReader from './HistoryReader';
import course from './course.json';

export const metadata = {
  title: 'CLAS 104 Study Notes | Aditya Ajay',
  description: 'Greek and Roman mythology study notes across 12 modules, with original video, reading, and reference links.',
};

export default function HistoryPage() {
  return <HistoryReader course={course} />;
}
