import StudentLoginPage from '@/app/student/login/page';
import StudentLoginLayout from '@/app/student/login/layout';

export default function Home() {
  return (
    <StudentLoginLayout>
      <StudentLoginPage />
    </StudentLoginLayout>
  );
}
