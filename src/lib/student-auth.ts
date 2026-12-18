import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { STUDENT_AUDIENCE, getJwtSecretKey } from './jwt-secret';

const STUDENT_COOKIE_NAME = 'ssu_student_session';

export interface StudentJwtPayload {
  studentId: string;
  regNumber: string;
  name: string;
  programmeId: string;
  programmeName: string;
}

export async function createStudentToken(payload: StudentJwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience(STUDENT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('4h')
    .sign(getJwtSecretKey());
}

export async function verifyStudentToken(token: string): Promise<StudentJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ['HS256'],
      audience: STUDENT_AUDIENCE,
    });
    return payload as unknown as StudentJwtPayload;
  } catch (error) {
    return null;
  }
}

export async function getStudentSession(): Promise<StudentJwtPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyStudentToken(token);
}

export async function setStudentSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(STUDENT_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 4 * 60 * 60, // 4 hours
  });
}

export async function clearStudentSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(STUDENT_COOKIE_NAME);
}
