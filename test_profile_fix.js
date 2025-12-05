// Simple test to verify profile.ejs template syntax is correct
const ejs = require('ejs');
const fs = require('fs');

// Read the profile.ejs template
const template = fs.readFileSync('./views/profile.ejs', 'utf8');

// Mock data that would be passed to the template
const mockData = {
  user: {
    username: 'testuser',
    balance: 1000.50,
    active: true,
    is_admin: false
  },
  error: null,
  success: 'Password updated successfully',
  csrfToken: 'test-csrf-token'
};

try {
  // Try to render the template
  const result = ejs.render(template, mockData);
  console.log('✅ Profile template rendered successfully!');
  console.log('✅ No syntax errors in profile.ejs');
  
  // Check if the status classes are properly applied
  if (result.includes('status-active')) {
    console.log('✅ Status classes are correctly applied');
  }
  
  // Save the rendered output for inspection
  fs.writeFileSync('./test_profile_output.html', result);
  console.log('📄 Rendered output saved to test_profile_output.html');
  
} catch (error) {
  console.error('❌ Error rendering profile template:', error.message);
  process.exit(1);
}
