## My system: PayoLumina: Thesis Adviser Matching

**Developer:** Kian Remotigue (BSIT-3B) 

### The problem in my own words 
Many student groups want the same popular teachers to help them, so some teachers get too many groups while other teachers get none at all. This makes things unfair and stressful for the teachers. My system fixes this by keeping count of how many groups each teacher has. Once a teacher reaches their full limit, the system stops new groups from choosing them.

### Roles
|          Role          |                            What they can do                           |
| --- | --- |
|  Research Coordinator  |      Sets limits for advisers and can reassign groups if needed.      |
|        Adviser         |  Views their own list, and accepts or declines requests sent to them. |
|     Student Group      |      Submits and withdraws up to three adviser requests in order.     |

### Resources (my database tables)
|   Resource   |                     Fields                     |
| --- | --- |
|   Advisers   |          id, name, field, max_groups           |
|   Requests   | id, group_id, adviser_id, choice_order, status |
|  Assignments |           id, group_id, adviser_id             |

### Key feature
The system checks if an adviser is already at their maximum group limit before accepting a new request. This has to be checked securely in PHP on the backend so users cannot bypass the limit through the React frontend interface.

### Rules (who can do what)
1. Student groups can only submit and withdraw their own requests.
2. Advisers can only accept or decline requests that are sent directly to them.
3. Only the research coordinator can change adviser limits and reassign groups.
