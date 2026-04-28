// Quick TPO setup script
// Run this in Node.js to create a TPO user

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://eqydeitsqzvpuucbfsyu.supabase.co';
const supabaseServiceKey = 'YOUR_SERVICE_ROLE_KEY'; // Get from Supabase dashboard

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function setupTPO() {
  try {
    // Create TPO user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: 'tpo@apsit.edu.in',
      password: 'tpo123456',
      email_confirm: true,
      user_metadata: {
        role: 'tpo'
      }
    });

    if (authError) throw authError;

    console.log('TPO user created:', authData.user.id);

    // Assign TPO role
    const { error: roleError } = await supabase
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: 'tpo'
      });

    if (roleError) throw roleError;

    console.log('TPO role assigned successfully!');
    console.log('Login credentials:');
    console.log('Email: tpo@apsit.edu.in');
    console.log('Password: tpo123456');

  } catch (error) {
    console.error('Setup failed:', error);
  }
}

setupTPO();
