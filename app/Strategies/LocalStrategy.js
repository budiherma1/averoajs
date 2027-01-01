import passport from 'passport';
import { Strategy } from 'passport-local';
import { UserRepository } from '#repositories';

/**
 * Session (cookie) login with email + password, for server-rendered pages.
 * The JSON API uses JWT instead: see AuthController and JwtStrategy.
 */
class LocalStrategy {
  config() {
    passport.use('local', new Strategy({ usernameField: 'email', passwordField: 'password' }, async (email, password, done) => {
      try {
        const user = await UserRepository.findByCredentials(email, password);
        if (!user) return done(null, false, { message: 'Invalid email or password' });
        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }));

    // only the id and the token version go into the session
    passport.serializeUser((user, done) => done(null, {
      id: user.id, tv: Number(user.token_version ?? 0),
    }));

    // logout-all, password resets and password changes increment users.token_version, which
    // ends the cookie sessions started before, like the access tokens (JwtStrategy). Sessions
    // stored by 2.5.0 and older hold the bare id: they count as version 0.
    passport.deserializeUser(async (stored, done) => {
      try {
        const { id, tv } = typeof stored === 'object' && stored !== null ? stored : { id: stored, tv: 0 };
        const user = await UserRepository.findActiveById(id);
        return done(null, user && Number(user.token_version ?? 0) === tv ? user : false);
      } catch (err) {
        return done(err);
      }
    });
  }

  authenticate(req, res, next) {
    passport.authenticate('local')(req, res, next);
  }
}

export default new LocalStrategy();
