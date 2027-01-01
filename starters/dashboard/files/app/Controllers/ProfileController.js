import { Users } from '#models';
import AuthService from '#app/Services/AuthService.js';

// fixed messages for ?status=...: nothing from the query string is shown as is
const STATUS = {
  saved: 'Your profile was saved.',
  password: 'Your password was changed. Sign in again on your other devices.',
};

const field = (body, name) => (typeof body?.[name] === 'string' ? body[name] : '');
const messageOf = (validation) => [].concat(validation.data.message).join(', ');

class ProfileController {
  /** GET /dashboard/profile */
  edit(req, res) {
    res.render('dashboard/profile', {
      title: 'Profile',
      status: STATUS[req.query.status] ?? null,
      errors: {},
      values: { first_name: req.user.first_name, last_name: req.user.last_name ?? '' },
    });
  }

  /** POST /dashboard/profile: first and last name, checked with the Users model rules. */
  async update(req, res) {
    const values = {
      first_name: field(req.body, 'first_name').trim(),
      last_name: field(req.body, 'last_name').trim(),
    };
    const validation = Users.validation(values, 'update');
    if (validation?.status === false) {
      return res.status(422).render('dashboard/profile', {
        title: 'Profile',
        status: null,
        values,
        errors: { [validation.data.column]: messageOf(validation) },
      });
    }
    await Users.query().findById(req.user.id)
      .patch({ ...values, last_name: values.last_name || null });
    return res.redirect('/dashboard/profile?status=saved');
  }

  /**
   * POST /dashboard/password: needs the current password. Every other session of the user
   * ends, in browsers and in the API (AuthService.changePassword); this one is started again.
   */
  async password(req, res, next) {
    const current = field(req.body, 'current_password');
    const password = field(req.body, 'new_password');
    const values = { first_name: req.user.first_name, last_name: req.user.last_name ?? '' };
    const fail = (errors) => res.status(422).render('dashboard/profile', {
      title: 'Profile', status: null, values, errors,
    });

    if (password !== field(req.body, 'new_password_confirmation')) return fail({ new_password: 'does not match the confirmation' });
    const result = await AuthService.changePassword(req.user, current, password);
    if (result.status === false) {
      const name = result.data.column === 'password' ? 'new_password' : result.data.column;
      return fail({ [name]: messageOf(result) });
    }
    return req.login(result.data, (err) => (err ? next(err) : res.redirect('/dashboard/profile?status=password')));
  }
}

export default new ProfileController();
