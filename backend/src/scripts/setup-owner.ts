import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

// Load env from one level up (backend root)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function setupOwner() {
    const email = 'singhayush3806@gmail.com';
    const password = '123456';
    const academyId = '00000000-0000-0000-0000-000000000000'; // Default Imperial Chess Academy

    console.log(`Setting up owner: ${email}...`);

    try {
        // 1. Check if user exists
        const { data: users, error: listError } = await supabase.auth.admin.listUsers();
        if (listError) throw listError;

        const existingUser = users.users.find(u => u.email === email);

        if (existingUser) {
            console.log('User already exists. Updating password and metadata...');
            const { error: updateError } = await supabase.auth.admin.updateUserById(
                existingUser.id,
                { 
                    password: password,
                    user_metadata: { 
                        role: 'Owner',
                        academy_id: academyId,
                        full_name: 'Ayush Singh'
                    }
                }
            );
            if (updateError) throw updateError;
            console.log('Owner updated successfully.');
        } else {
            console.log('User does not exist. Creating new owner...');
            const { error: createError } = await supabase.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { 
                    role: 'Owner',
                    academy_id: academyId,
                    full_name: 'Ayush Singh'
                }
            });
            if (createError) throw createError;
            console.log('Owner created successfully.');
        }
    } catch (err: any) {
        console.error('Error setting up owner:', err.message);
    }
}

setupOwner();
