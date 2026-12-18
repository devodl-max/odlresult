import { getAdminSession, createAdminToken } from '../src/lib/auth';
import { isSafeInternalRoute, getSafeRedirectPath } from '../src/lib/safe-redirect';
import { getSafeStoragePath } from '../src/lib/file-security';

async function testAdminSecurity() {
  console.log('🔒 Testing Admin Authentication & Routing Security Rules...');

  // 1. CSPT Route Allowlist Validation
  console.log('\n[Test 1] Client-Side Path Traversal (CSPT) Protection...');
  const testUrls = [
    { url: '/admin/dashboard', expected: true },
    { url: '/admin/results/upload', expected: true },
    { url: '/admin/login', expected: true },
    { url: '//evil.com/phishing', expected: false },
    { url: 'https://attacker.com', expected: false },
    { url: 'javascript:alert(1)', expected: false },
    { url: 'data:text/html,<script>alert(1)</script>', expected: false },
    { url: '/admin/dashboard/../../etc/passwd', expected: false },
  ];

  for (const t of testUrls) {
    const isSafe = isSafeInternalRoute(t.url);
    if (isSafe === t.expected) {
      console.log(`  ✅ Passed: '${t.url}' => ${isSafe ? 'ALLOWED' : 'BLOCKED'}`);
    } else {
      console.error(`  ❌ Failed: '${t.url}' expected ${t.expected} but got ${isSafe}`);
      process.exit(1);
    }
  }

  // 2. Server-Side File Path Security (Directory Traversal Defense)
  console.log('\n[Test 2] Server-Side File Path Traversal Defense...');
  const testFilenames = [
    'student_2026_Sem_I.pdf',
    '../../etc/passwd.pdf',
    '..\\..\\windows\\system32.pdf',
  ];

  for (const fn of testFilenames) {
    const safePath = getSafeStoragePath(fn);
    if (!safePath.includes('..') && safePath.includes('storage/grade-cards')) {
      console.log(`  ✅ Passed: '${fn}' safely resolved to '${safePath}'`);
    } else {
      console.error(`  ❌ Failed: Directory traversal leak detected on '${fn}'`);
      process.exit(1);
    }
  }

  console.log('\n🎉 Admin Security & CSPT Verification PASSED cleanly!');
}

testAdminSecurity().catch((err) => {
  console.error('❌ Security test failed:', err);
  process.exit(1);
});
