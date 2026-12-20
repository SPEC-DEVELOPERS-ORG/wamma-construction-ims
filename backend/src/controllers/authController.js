import authService from "../services/authService.js";

// POST /api/auth/register
export const register = async (req, res, next) => {
  try {
    const data = await authService.registerUser(req.validatedBody);

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const data = await authService.loginUser(req.validatedBody);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/me
export const getMe = async (req, res, next) => {
  try {
    const data = await authService.getCurrentUserProfile(
      req.user.id,
      req.user.companyId,
    );

    return res.status(200).json({
      success: true,
      message: "Authenticated user fetched successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/auth/me/password
export const changePassword = async (req, res, next) => {
  try {
    await authService.changeUserPassword(req.user.id, req.validatedBody);

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. Please log in again with your new password.",
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/roles
export const getRoles = async (req, res, next) => {
  try {
    const roles = await authService.listAvailableRoles();

    return res.status(200).json({
      success: true,
      message: "Roles fetched successfully.",
      data: { roles },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/users (Administrator only)
export const listUsers = async (req, res, next) => {
  try {
    const result = await authService.listUsers(req.query);

    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/users (Administrator only)
export const createUserByAdmin = async (req, res, next) => {
  try {
    const user = await authService.createUserByAdmin(req.validatedBody);

    return res.status(201).json({
      success: true,
      message: "User account created successfully.",
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/auth/users/:id/role (Administrator only)
export const updateUserRole = async (req, res, next) => {
  try {
    const user = await authService.updateUserRoleByAdmin(
      req.user.id,
      Number(req.params.id),
      req.validatedBody.roleName,
    );

    return res.status(200).json({
      success: true,
      message: "User role updated successfully.",
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/auth/users/:id/status (Administrator only)
export const updateUserStatus = async (req, res, next) => {
  try {
    const user = await authService.updateUserStatusByAdmin(
      req.user.id,
      Number(req.params.id),
      req.validatedBody.isActive,
    );

    return res.status(200).json({
      success: true,
      message: `User account ${user.isActive ? "activated" : "deactivated"} successfully.`,
      data: { user },
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/select-company
export const selectCompany = async (req, res, next) => {
  try {
    const data = await authService.selectCompanyWorkspace(
      req.user.id,
      req.validatedBody.companyId,
    );

    return res.status(200).json({
      success: true,
      message: "Company selected successfully.",
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/accept-invitation
export const acceptInvitation = async (req, res, next) => {
  try {
    await authService.acceptCompanyInvitation(req.validatedBody);

    return res.status(201).json({
      success: true,
      message: "Invitation accepted. You can now log in.",
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  authService.logoutUser(req.user);

  return res.status(200).json({
    success: true,
    message: "Logged out. Your access token has been revoked.",
  });
};
