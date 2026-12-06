/** @type {import('next').NextConfig} */
const nextConfig = {
    basePath: '', // Remove basePath if you're using custom domains like adityaajay.dev
    trailingSlash: true, // Adds trailing slash to URLs (e.g., `/about/`)
    images: {
      unoptimized: true, // Disable image optimization since GitHub Pages doesn't support it
    },
  };
  
export default nextConfig;