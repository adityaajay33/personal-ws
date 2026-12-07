import BlogWorkspace from './BlogWorkspace';

export const metadata = {
  title: 'Blog | Aditya Ajay',
  description: 'Aditya Ajay’s blog.',
  alternates: { canonical: 'https://adityaajay.com/blog/' },
};

export default function Blog() {
  return <BlogWorkspace />;
}
