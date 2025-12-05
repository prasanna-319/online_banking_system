const http = require('http');
const querystring = require('querystring');

// Function to extract CSRF token from HTML
function extractCsrfToken(html) {
  const match = html.match(/name="_csrf" value="([^"]+)"/);
  return match ? match[1] : null;
}

// Function to parse cookies from response headers
function parseCookies(cookieHeaders) {
  if (!cookieHeaders) return '';
  return cookieHeaders.map(cookie => cookie.split(';')[0]).join('; ');
}

// GET /login to get CSRF token and session cookie
const getOptions = {
  hostname: 'localhost',
  port: 3003,
  path: '/login',
  method: 'GET',
  headers: {
    'User-Agent': 'NodeJS Test Script'
  }
};

const req = http.request(getOptions, (res) => {
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  res.on('end', () => {
    const csrfToken = extractCsrfToken(data);
    const cookies = parseCookies(res.headers['set-cookie']);

    if (!csrfToken) {
      console.log('Failed to extract CSRF token');
      return;
    }
    console.log('CSRF Token extracted:', csrfToken);
    console.log('Session cookies:', cookies);

    // Now POST login with credentials
    const postData = querystring.stringify({
      username: 'prasanna',
      password: '123@123',
      _csrf: csrfToken
    });

    const postOptions = {
      hostname: 'localhost',
      port: 3003,
      path: '/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
        'User-Agent': 'NodeJS Test Script',
        'Cookie': cookies
      }
    };

    const postReq = http.request(postOptions, (postRes) => {
      let postDataResp = '';
      postRes.on('data', (chunk) => {
        postDataResp += chunk;
      });
      postRes.on('end', () => {
        console.log('Login response status:', postRes.statusCode);
        console.log('Login response location:', postRes.headers.location);

        if (postRes.statusCode === 302 && postRes.headers.location === '/dashboard') {
          console.log('✅ Admin login successful: Redirected to /dashboard');

          // Now test admin access
          const adminCookies = parseCookies(postRes.headers['set-cookie']) || cookies;
          const adminOptions = {
            hostname: 'localhost',
            port: 3003,
            path: '/admin',
            method: 'GET',
            headers: {
              'User-Agent': 'NodeJS Test Script',
              'Cookie': adminCookies
            }
          };

          const adminReq = http.request(adminOptions, (adminRes) => {
            let adminData = '';
            adminRes.on('data', (chunk) => {
              adminData += chunk;
            });
            adminRes.on('end', () => {
              if (adminRes.statusCode === 200 && adminData.includes('Admin Panel')) {
                console.log('✅ Admin panel access successful');
              } else {
                console.log('❌ Admin panel access failed. Status:', adminRes.statusCode);
              }
            });
          });

          adminReq.on('error', (e) => {
            console.error('Admin request error:', e);
          });

          adminReq.end();

        } else if (postDataResp.includes('Invalid username or password')) {
          console.log('❌ Admin login failed: Invalid credentials');
        } else {
          console.log('❌ Admin login failed. Status:', postRes.statusCode, 'Response preview:', postDataResp.substring(0, 300));
        }
      });
    });

    postReq.on('error', (e) => {
      console.error('POST request error:', e);
    });

    postReq.write(postData);
    postReq.end();
  });
});

req.on('error', (e) => {
  console.error('GET request error:', e);
});

req.end();
