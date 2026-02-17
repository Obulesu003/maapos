import CustomerDetailClient from './CustomerDetailClient';

// Required for static export - must return at least one param for Next.js to accept it
// The actual customer data is loaded client-side via useParams + Supabase
export async function generateStaticParams() {
    return [{ id: '_' }];
}

export default function CustomerDetailPage() {
    return <CustomerDetailClient />;
}
