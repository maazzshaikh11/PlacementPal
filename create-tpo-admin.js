// Create TPO Admin User Script
// Run this with Node.js after setting up environment

import { createClient } from '@supabase/supabase-js';

// You need to get these from your Supabase project settings
const supabaseUrl = 'https://eqydeitsqzvpuucbfsyu.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY; // Get from Supabase Dashboard > Settings > API

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function createTPOAdmin() {
  try {
    console.log('Creating TPO admin user...');

    // Step 1: Create the user in auth
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: 'muazshaikh7861@gmail.com',
      password: 'tpoadmin',
      email_confirm: true,
      user_metadata: {
        role: 'tpo',
        is_admin: true
      }
    });

    if (authError) {
      console.error('Error creating auth user:', authError);
      return;
    }

    console.log('✅ Auth user created:', authData.user.id);

    // Step 2: Assign TPO role in user_roles table
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: 'tpo'
      });

    if (roleError) {
      console.error('Error assigning role:', roleError);
      return;
    }

    console.log('✅ TPO role assigned successfully!');
    console.log('\n🎉 TPO Admin Setup Complete!');
    console.log('Login Credentials:');
    console.log('📧 Email: muazshaikh7861@gmail.com');
    console.log('🔑 Password: tpoadmin');
    console.log('🌐 Login URL: http://localhost:5173/tpo-admin-login');

  } catch (error) {
    console.error('Setup failed:', error);
  }
}

// Instructions
console.log('📋 To run this script:');
console.log('1. Get your SERVICE_ROLE_KEY from Supabase Dashboard');
console.log('2. Replace YOUR_SERVICE_ROLE_KEY in this file');
console.log('3. Run: node create-tpo-admin.js');
console.log('\n⚠️  Make sure to keep the service key secure!');
console.log('\nStarting setup...\n');

createTPOAdmin();
