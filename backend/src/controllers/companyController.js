import companyService from "../services/companyService.js";

function wrap(handler, message, statusCode = 200) {
  return async (req, res, next) => {
    try {
      const data = await handler(req);
      return res.status(statusCode).json({ success: true, message, data });
    } catch (error) {
      return next(error);
    }
  };
}

export function createCompanyController(service = companyService) {
  return {
    listCompanies: wrap(
      (req) => service.listCompanies(req.query),
      "Companies fetched successfully.",
    ),
    getCompany: wrap(
      (req) => service.getCompany(Number(req.params.id)),
      "Company fetched successfully.",
    ),
    listCompanyRoles: wrap(
      () => service.listCompanyRoles(),
      "Roles fetched successfully.",
    ),
    listCompanyMembers: wrap(
      (req) => service.listCompanyMembers(Number(req.params.id)),
      "Company members fetched successfully.",
    ),
    createCompany: wrap(
      (req) =>
        service.createCompany(req.validatedBody, req.user?.id),
      "Company created successfully.",
      201,
    ),
    approveCompany: wrap(
      (req) => service.approveCompany(Number(req.params.id)),
      "Company approved successfully.",
    ),
    suspendCompany: wrap(
      (req) => service.suspendCompany(Number(req.params.id)),
      "Company suspended successfully.",
    ),
    listCompanyInvitations: wrap(
      (req) => service.listInvitations(req.query, Number(req.params.id)),
      "Company invitations fetched successfully.",
    ),
    createCompanyInvitation: wrap(
      (req) =>
        service.createInvitation(
          req.validatedBody,
          req.user?.id,
          Number(req.params.id),
        ),
      "Invitation created successfully.",
      201,
    ),
    listInvitations: wrap(
      (req) => service.listInvitations(req.query),
      "Invitations fetched successfully.",
    ),
    getInvitation: wrap(
      (req) => service.getInvitation(Number(req.params.id)),
      "Invitation fetched successfully.",
    ),
    createInvitation: wrap(
      (req) => service.createInvitation(req.validatedBody, req.user?.id),
      "Invitation created successfully.",
      201,
    ),
    revokeInvitation: wrap(
      (req) => service.revokeInvitation(Number(req.params.id)),
      "Invitation revoked successfully.",
    ),
  };
}

const companyController = createCompanyController(companyService);

export default companyController;
