# Task Manager Frontend

A modern, responsive React frontend for the Flow project management application.



## 📋 Table of Contents
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Project Structure](#-project-structure)
- [Authentication](#-authentication)
- [User Roles](#-user-roles)
- [Styling](#-styling)
- [Responsive Design](#-responsive-design)
- [State Management](#-state-management)
- [Testing](#-testing)
- [Dependencies](#-dependencies)
- [Contributing](#-contributing)
- [License](#-license)
- [Acknowledgements](#-acknowledgements)
- [Roadmap](#-roadmap)

## 🚀 Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/kkrajid/taskmanager_frontend.git
   cd taskmanager-frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   # or
   yarn install
   ```

3. Configure the API endpoint:
   1. Open `src/services/api.js`
   2. Update the `API_BASE_URL` to point to your backend server
   
4. Start the development server:
   ```bash
   npm run dev
   # or
   yarn dev
   ```

5. Build for production:
   ```bash
   npm run build
   # or
   yarn build
   ```

## 🔧 Configuration

### Environment Variables

Create a `.env` file in the root directory with the following variables:
```
VITE_API_URL=http://your-backend-api-url/api/v1
```

### API Configuration

The application expects a RESTful API with the following endpoints:
- Authentication: `/auth/login/`, `/auth/register/`, etc.
- Users: `/users/`
- Projects: `/projects/`
- Tasks: `/tasks/`
- Dashboard: `/dashboard/`

## 🧩 Project Structure

```
src/
├── components/        # Reusable UI components
├── pages/             # Page components
├── services/          # API services
├── utils/             # Utility functions
├── hooks/             # Custom React hooks
├── App.tsx            # Main application component
└── main.tsx           # Application entry point
```

## 🔐 Authentication

The application uses JWT token-based authentication:
- Access tokens for API requests
- Refresh tokens for obtaining new access tokens
- Local storage for token persistence
- Automatic token refresh on expiration

## 👥 User Roles

- **SuperAdmin**: Full access to all features
- **Admin**: Project management and limited user management
- **User**: Task management and reporting for assigned projects

## 🎨 Styling

The application uses a combination of:
- Tailwind CSS for utility-based styling
- Chart.js for data visualization
- Custom components for UI elements

## 📱 Responsive Design

The application is fully responsive and works on:
- Desktop browsers
- Tablets
- Mobile devices

## 🔄 State Management

- React Query for server state management
- React Context for global application state
- Local component state for UI interactions

## 🧪 Testing

```bash
# Run tests
npm run test
# or
yarn test
```

## 📦 Dependencies

- React
- React Router
- React Query
- Chart.js
- Axios
- Tailwind CSS
- React DnD (for Kanban board)
- React Toastify (for notifications)

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request



## 🙏 Acknowledgements

- [React](https://reactjs.org/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Chart.js](https://www.chartjs.org/)
- [React Query](https://react-query.tanstack.com/)


