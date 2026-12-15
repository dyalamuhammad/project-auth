import Layout from "../components/Layout";
import useUser from "../lib/useUser";

export default function Profile() {
  const user = useUser();
  if (!user) return null;

  return (
    <Layout user={user} title="Profil">
      <table>
        <tbody>
          <tr>
            <td>
              <b>ID</b>
            </td>
            <td>{user.id}</td>
          </tr>
          <tr>
            <td>
              <b>Email</b>
            </td>
            <td>{user.email}</td>
          </tr>
          <tr>
            <td>
              <b>Username</b>
            </td>
            <td>{user.username}</td>
          </tr>
          <tr>
            <td>
              <b>Role</b>
            </td>
            <td>{user.role}</td>
          </tr>
          <tr>
            <td>
              <b>Dibuat</b>
            </td>
            <td>{new Date(user.created_at).toLocaleString()}</td>
          </tr>
        </tbody>
      </table>
    </Layout>
  );
}
