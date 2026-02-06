# Access Control Dashboard

A full-stack web application for managing and visualizing access control data with advanced filtering, reporting, and user management capabilities. Built with Node.js/Express backend and vanilla JavaScript frontend.

## Features

✨ **Core Functionality**
- 🔐 Secure JWT-based authentication with role-based access control
- 📊 Real-time data visualization and advanced filtering
- 📁 Dual data source support (CSV uploads and database integration)
- 📥 Import access records from CSV files
- 📤 Export reports to CSV and Excel formats
- 🔑 User account management (admin-only)
- 🔄 Password reset via email (with SMTP configuration)
- 💾 Automatic database backups
- 🪟 Windows Service integration (runs as system service)

**Data Management**
- Multi-column filtering and sorting
- Date range filtering
- Company/organization filtering
- Access status tracking (Granted/Denied)
- Detailed access logs with timestamps
- Area and device categorization

**Security**
- Password hashing with bcrypt
- JWT token-based authentication
- HTTPS ready (production deployment)
- Encrypted credential storage
- Environment-based configuration (no hardcoded secrets)
- SQL injection prevention
- CORS protection

## Tech Stack

**Backend**
- Node.js with Express.js
- SQLite3 (local database)
- PostgreSQL support (optional external database)
- Nodemailer (email notifications)
- jsonwebtoken (JWT authentication)
- bcryptjs (password hashing)
- dotenv (environment configuration)

**Frontend**
- HTML5/CSS3
- Vanilla JavaScript (no framework dependencies)
- Tailwind CSS (utility-first CSS)
- DataTables (advanced data grid)
- SheetJS (Excel export)
- PapaParse (CSV parsing)

## Project Structure

```
database-dashboard/
├── backend/
│   ├── src/
│   │   ├── server.js              # Express server and API routes
│   │   └── db.js                  # Database initialization and queries
│   ├── data/                      # Database storage (auto-created)
│   ├── logs/                      # Service logs (when running as service)
│   ├── backups/                   # Automatic database backups
│   ├── package.json               # Node.js dependencies
│   └── .env.example               # Environment variable template
├── frontend/
│   ├── index.html                 # Dashboard page
│   ├── login.html                 # Login page
│   ├── admin.html                 # User management page
│   ├── forgot.html                # Password recovery page
│   ├── reset.html                 # Password reset page
│   ├── auth.js                    # Authentication client library
│   ├── app.js                     # Dashboard application logic
│   ├── styles.css                 # Custom styles
│   ├── sample-data.csv            # Sample data for demo
│   └── assets/                    # Images and static files
├── scripts/
│   ├── install-windows-service.ps1   # Service installation script
│   └── uninstall-windows-service.ps1 # Service removal script
├── docs/
│   └── old/                       # Archived files (not committed)
├── .gitignore                     # Git ignore rules
└── README.md                      # This file
```

## Installation

### Prerequisites

- **Node.js 14+** - Download from [nodejs.org](https://nodejs.org/)
- **npm** - Comes with Node.js
- **Windows Service Support** (optional) - Requires NSSM

### Quick Start

1. **Clone or extract the project**
```bash
git clone https://github.com/yourusername/access-control-dashboard.git
cd access-control-dashboard
```

2. **Install backend dependencies**
```bash
cd backend
npm install
cd ..
```

3. **Configure environment variables**
```bash
# Copy the example file
cp backend/.env.example backend/.env

# Edit .env and update settings (optional):
# - PORT: Server port (default: 3000)
# - JWT_SECRET: Change to a secure random string
# - ADMIN_DEFAULT_PASSWORD: Change default admin password
# - SMTP settings: For password reset emails (optional)
# - PostgreSQL settings: For external database (optional)
```

4. **Start the backend server**
```bash
cd backend
npm start
```

The application will be available at: **http://localhost:3000**

5. **Login with default credentials**
   - Username: `admin`
   - Password: `admin123` (or your configured password)

⚠️ **Important:** Change the default admin password immediately after first login!

## Configuration

### Environment Variables (.env)

Create a `.env` file in the `backend/` directory:

```env
# ===== SERVER CONFIGURATION =====
PORT=3000
JWT_SECRET=your-very-long-random-secret-key-at-least-32-characters
BASE_URL=http://localhost:3000

# ===== ADMIN CREDENTIALS =====
ADMIN_DEFAULT_PASSWORD=admin123

# ===== DATABASE AND DIRECTORIES =====
DB_FILE=./data/dashboard.sqlite
STATIC_DIR=../frontend
BACKUP_DIR=./backups

# ===== SMTP CONFIGURATION (Optional - for password reset emails) =====
# Gmail Example:
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_SECURE=false
# SMTP_USER=your-email@gmail.com
# SMTP_PASS=your-app-password
# SMTP_FROM="Dashboard Support" <your-email@gmail.com>

# ===== POSTGRESQL (Optional - for external database) =====
# PG_HOST=127.0.0.1
# PG_PORT=5432
# PG_DATABASE=your-database-name
# PG_USER=your-postgres-user
# PG_PASSWORD=your-postgres-password
```

### Default Ports
- **3000** - Web application

## Usage

### Dashboard

1. **Login** to access the dashboard
2. **View Data** - See all access control records
3. **Filter Data** - Use column filters and date range selection
4. **Search** - Find specific records by name, device, or company
5. **Export Reports**
   - Click "Export CSV" for filtered data in CSV format
   - Click "Export Excel" for detailed Excel spreadsheet
6. **Upload CSV** - Import access records from CSV file
   - Columns: `DataHora, Nome, Area, Dispositivo, Autorizacao, Empresa`

### Admin Panel

1. **Access Admin Page** - Click your username → "User Management"
2. **Create Users** - Add new dashboard users
3. **Manage Users** - Edit or delete existing users
4. **Manage Access** - Assign users to specific areas/devices

### Password Reset

1. **Forgot Password** - Click "Forgot password?" on login page
2. **Enter Credentials** - Provide username or email
3. **Check Email** - Password reset link sent to registered email
4. **Reset Password** - Click link and set new password
   - ⚠️ Requires SMTP configuration to work
   - Without SMTP: Check backend console for reset link

## Running as Windows Service

### Installation

1. **Install NSSM** (Non-Sucking Service Manager)
   - Download from: https://nssm.cc/download
   - Extract to: `C:\Program Files\nssm\`

2. **Open PowerShell as Administrator**

3. **Run installation script**
```powershell
# Navigate to project root
cd "path\to\database-dashboard"

# Run the installation script
.\scripts\install-windows-service.ps1
```

The script will:
- Check for Node.js and NSSM
- Install npm dependencies
- Create the Windows Service
- Configure logging
- Start the service automatically

### Service Management

**View service status**
```powershell
Get-Service -Name "AccessDashboard"
```

**Start service**
```powershell
Start-Service -Name "AccessDashboard"
```

**Stop service**
```powershell
Stop-Service -Name "AccessDashboard"
```

**Restart service**
```powershell
Restart-Service -Name "AccessDashboard"
```

**View logs** (last 50 lines)
```powershell
Get-Content ".\backend\logs\stdout.log" -Tail 50
```

**Uninstall service**
```powershell
.\scripts\uninstall-windows-service.ps1
```

## API Documentation

### Authentication Endpoints

#### Login
```
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}

Response: { "token": "jwt_token_here", "ok": true }
```

#### Get Current User
```
GET /api/auth/me
Authorization: Bearer {token}

Response: { "id": 1, "username": "admin", "role": "admin" }
```

#### Logout
```
POST /api/auth/logout
Authorization: Bearer {token}

Response: { "ok": true }
```

#### Request Password Reset
```
POST /api/auth/forgot
Content-Type: application/json

{
  "username": "admin"    // or "email": "user@example.com"
}

Response: { "message": "If user exists, email sent" }
```

#### Reset Password
```
POST /api/auth/reset
Content-Type: application/json

{
  "token": "reset_token_from_email",
  "password": "newpassword123"
}

Response: { "message": "Password reset successfully" }
```

### User Management Endpoints

#### Get All Users
```
GET /api/users
Authorization: Bearer {admin_token}

Response: [
  { "id": 1, "username": "admin", "role": "admin" },
  { "id": 2, "username": "user1", "role": "user" }
]
```

#### Create User
```
POST /api/users
Authorization: Bearer {admin_token}
Content-Type: application/json

{
  "username": "newuser",
  "password": "temppassword123"
}

Response: { "id": 3, "username": "newuser", "role": "user" }
```

#### Delete User
```
DELETE /api/users/{id}
Authorization: Bearer {admin_token}

Response: { "ok": true }
```

### Data Endpoints

#### Get Access Records
```
GET /api/records?offset=0&limit=50&search=term
Authorization: Bearer {token}

Response: {
  "records": [ ... ],
  "total": 1000
}
```

#### Upload CSV
```
POST /api/upload
Authorization: Bearer {token}
Content-Type: multipart/form-data

File: access_records.csv

Response: { "uploaded": 100, "ok": true }
```

#### Get Backup List
```
GET /api/backups
Authorization: Bearer {token}

Response: {
  "backups": ["dashboard-2025-02-06.sqlite", ...]
}
```

## Development

### Running in Development Mode

```bash
cd backend
npm install
npm start
```

The application will start with hot-reload disabled (suitable for development).

### Making Changes

**Backend Changes**
- Edit files in `backend/src/`
- Restart the server to apply changes
- Changes to `db.js` require server restart

**Frontend Changes**
- Edit files in `frontend/`
- Changes are reflected on page reload (no build step required)
- Static files are served from the `frontend/` directory

### Debugging

**View detailed logs**
```bash
# With npm start - logs output to console
npm start
```

**Check database**
```bash
# Install sqlite3 CLI
npm install -g sqlite3

# Open database
sqlite3 backend/data/dashboard.sqlite

# View tables
.tables

# Query data
SELECT * FROM access_records LIMIT 10;
```

## Deployment

### Production Checklist

- [ ] Change `JWT_SECRET` to a secure random string (32+ characters)
- [ ] Change `ADMIN_DEFAULT_PASSWORD` to a strong password
- [ ] Update `BASE_URL` to your production domain
- [ ] Configure SMTP for email notifications
- [ ] Set up HTTPS/SSL certificate
- [ ] Use environment variables from `.env` (never hardcode secrets)
- [ ] Set up database backups (automatic backups to `./backups/`)
- [ ] Configure reverse proxy (Nginx/Apache) if needed
- [ ] Set up monitoring and log rotation
- [ ] Test all features before going live

### Nginx Reverse Proxy Example

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Windows Deployment

1. **Use the provided PowerShell script** to install as Windows Service
2. **Configure system startup** - Service runs automatically on boot
3. **Monitor service** - Check logs in `backend/logs/`
4. **Set up backups** - Database backups saved to `backend/backups/`

## Security Features

### Implemented
- ✅ JWT token-based authentication
- ✅ Password hashing with bcrypt (10 salt rounds)
- ✅ HTTPS ready (configure in reverse proxy)
- ✅ CORS protection
- ✅ SQL injection prevention (parameterized queries)
- ✅ XSS protection (output encoding)
- ✅ Environment-based configuration (no hardcoded secrets)
- ✅ Automatic session timeout
- ✅ Rate limiting ready (add middleware as needed)

### Best Practices
1. Always change default admin password
2. Use strong JWT_SECRET (32+ random characters)
3. Enable HTTPS in production
4. Configure SMTP for password resets
5. Regular database backups
6. Keep Node.js and dependencies updated
7. Monitor logs for suspicious activity

## Troubleshooting

### Service won't start
- Check if Port 3000 is already in use: `netstat -ano | findstr :3000`
- View service logs: `Get-Content ".\backend\logs\stdout.log" -Tail 50`
- Ensure NSSM is installed correctly: `"C:\Program Files\nssm\win64\nssm.exe" status AccessDashboard`

### Login failing
- Verify database exists: `backend/data/dashboard.sqlite`
- Check admin user: `sqlite3 backend/data/dashboard.sqlite "SELECT * FROM users WHERE role='admin';"`
- Ensure JWT_SECRET is configured in `.env`

### Email/Password reset not working
- Configure SMTP settings in `.env`
- Test SMTP credentials: Check backend logs for errors
- Without SMTP: Reset link printed to console

### Port 3000 already in use
```bash
# Find process using port
netstat -ano | findstr :3000

# Kill process (replace PID with actual process ID)
taskkill /PID <PID> /F

# Or change port in .env
PORT=3001
```

### Database locked error
- Stop the service and restart
- Check if another process has the database open
- Ensure backups directory has write permissions

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Author

Created as a portfolio project demonstrating full-stack web development with Node.js and vanilla JavaScript.

## Support

For issues and questions:
- Check the [Troubleshooting](#troubleshooting) section
- Review the [API Documentation](#api-documentation)
- Check backend logs in `backend/logs/`

---

**Last Updated:** February 6, 2025
**Version:** 1.0.0
