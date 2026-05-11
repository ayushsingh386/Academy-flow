
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

async function testJwt() {
    console.log('JWT_SECRET present:', !!JWT_SECRET);
    if (!JWT_SECRET) return;

    const payload = {
        id: 'test-id',
        username: 'test-user',
        role: 'Coach',
        academyId: '00000000-0000-0000-0000-000000000000',
        type: 'staff'
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
    console.log('Generated Token:', token);

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        console.log('Verified Decoded:', decoded);
    } catch (err) {
        console.error('Verification failed:', err);
    }
}

testJwt();
