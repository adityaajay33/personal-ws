import AdminCat from './AdminCat';
import styles from '../../styles/blog.module.css';

export const metadata = {
  title: 'Blog | Aditya Ajay',
  description: 'Aditya Ajay’s blog.',
  alternates: { canonical: 'https://adityaajay.com/blog/' },
};

export default function Blog() {
  return (
    <main className={styles.blog}>
      <h1 className={styles.title}>Blog</h1>
      <AdminCat />
    </main>
  );
}
