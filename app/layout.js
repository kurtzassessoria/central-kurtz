import './globals.css';
import Shell from '@/components/Shell';
export const metadata = { title: 'Central Kurtz' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function Root({ children }) {
  return (<html lang="pt-BR"><head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  </head><body><Shell>{children}</Shell></body></html>);
}
