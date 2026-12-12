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
      message: "Password updated successfully.",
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
  // With stateless JWT access tokens, the client must discard its token.
  // Immediate server-side revocation can be added via token_version or a blacklist.
  return res.status(200).json({
    success: true,
    message: "Logged out. Please discard your access token.",
  });
};
