import type { CheckKind } from '../../engine/assistant/mathCheck';

export interface ExpressionDrill {
  kind: CheckKind;
  source: string;
  formula: string;
  question: string;
  hint: string;
  example: string;
}

const exercise =
  (kind: CheckKind) =>
  (
    source: string,
    formula: string,
    question: string,
    hint: string,
    example: string,
  ): ExpressionDrill => ({ kind, source, formula, question, hint, example });
const identity = exercise('identity');
const derivative = exercise('derivative');
const integral = exercise('integral');
const L = String.raw;

// The example is a worked reference. The checker evaluates the supplied expression
// itself so that different valid forms can be explored without affecting a grade.
export const drills: Record<string, ExpressionDrill> = {
  'alg-fsu/square': identity(
    '(x-3)^2',
    L`(x-3)^2`,
    'Розкрийте дужки.',
    'Подвоєний добуток має від’ємний знак.',
    'x^2-6x+9',
  ),
  'alg-fsu/cubes': identity(
    '(x+2)^3',
    L`(x+2)^3`,
    'Розкрийте куб суми.',
    'Коефіцієнти при чотирьох доданках — 1, 3, 3, 1.',
    'x^3+6x^2+12x+8',
  ),
  'alg-powers/exponents': identity(
    'x^3*x^4',
    L`x^3 x^4`,
    'Запишіть одним степенем.',
    'При множенні додаємо показники.',
    'x^7',
  ),
  'alg-powers/roots': identity(
    'sqrt(x^2)',
    L`\sqrt{x^2}`,
    'Спростіть для довільного дійсного x.',
    'Чи може результат бути від’ємним? Для модуля використайте abs(x).',
    'abs(x)',
  ),
  'alg-quad/quadratic': identity(
    'x^2-5x+6',
    L`x^2-5x+6`,
    'Розкладіть на два лінійні множники.',
    'Знайдіть два числа із сумою 5 та добутком 6.',
    '(x-2)(x-3)',
  ),
  'alg-rat/domain': identity(
    '(x^2-1)/(x-1)',
    L`\frac{x^2-1}{x-1},\quad x\ne1`,
    'Скоротіть дріб. Збережіть обмеження на x.',
    'Розкладіть різницю квадратів. У початкового дробу в x = 1 є розрив.',
    'x+1',
  ),
  'alg-fn10/composition': identity(
    '(2x+1)^2',
    L`f(x)=x^2,\quad g(x)=2x+1`,
    'Запишіть f(g(x)) як суму степенів.',
    'Підставте весь вираз 2x + 1 замість аргументу.',
    '4x^2+4x+1',
  ),
  'alg-log/log-properties': identity(
    'ln(3x)',
    L`\ln(3x),\quad x>0`,
    'Розпишіть логарифм добутку.',
    'Одна частина суми буде сталою.',
    'ln(3)+ln(x)',
  ),
  'alg-trig-base/ratios': identity(
    'tan(x)',
    L`\tan x`,
    'Запишіть через синус і косинус.',
    'Поділіть вертикальну координату на горизонтальну. Пам’ятайте про нулі знаменника.',
    'sin(x)/cos(x)',
  ),
  'alg-trig-base/identity': identity(
    '1-sin(x)^2',
    L`1-\sin^2 x`,
    'Залиште тільки косинус.',
    'Пригадайте суму квадратів координат на одиничному колі.',
    'cos(x)^2',
  ),
  'alg-trig-base/reduction': identity(
    'cos(pi/2+x)',
    L`\cos(\tfrac{\pi}2+x)`,
    'Виразіть через синус кута x.',
    'Перевірте знак для малого додатного x у другій чверті.',
    '-sin(x)',
  ),
  'alg-trig-base/period': identity(
    'sin(x+4pi)',
    L`\sin(x+4\pi)`,
    'Зведіть до функції кута x.',
    'Скільки повних обертів у 4π?',
    'sin(x)',
  ),
  'alg-trig-adv/sum': identity(
    'cos(x+pi/3)',
    L`\cos(x+\tfrac{\pi}3)`,
    'Розкрийте косинус суми.',
    'Почніть із добутку косинусів і відніміть добуток синусів.',
    'cos(x)/2-sqrt(3)*sin(x)/2',
  ),
  'alg-trig-adv/tan-sum': identity(
    'tan(x+pi/4)',
    L`\tan(x+\tfrac{\pi}4)`,
    'Виразіть через тангенс x на спільній області визначення.',
    'У знаменнику одиниця мінус добуток тангенсів.',
    '(tan(x)+1)/(1-tan(x))',
  ),
  'alg-trig-adv/double-cos': identity(
    'cos(2x)',
    L`\cos 2x`,
    'Відновіть формулу через квадрат синуса або косинуса.',
    'Підставте x = 0. Відповідь повинна дати 1.',
    '1-2sin(x)^2',
  ),
  'alg-trig-adv/double-sin': identity(
    'sin(2x)',
    L`\sin 2x`,
    'Запишіть через синус і косинус x.',
    'При x + x виникають два однакові добутки.',
    '2sin(x)cos(x)',
  ),
  'alg-trig-adv/triple': identity(
    'cos(3x)',
    L`\cos 3x`,
    'Залиште лише степені cos x.',
    'Розкрийте cos(2x + x). Замініть sin²x на 1 − cos²x.',
    '4cos(x)^3-3cos(x)',
  ),
  'alg-trig-adv/reduce': identity(
    'sin(x)^2',
    L`\sin^2 x`,
    'Понизьте степінь за допомогою косинуса.',
    'Виразіть квадрат синуса з cos 2x.',
    '(1-cos(2x))/2',
  ),
  'alg-trig-adv/half': identity(
    'cos(x/2)^2',
    L`\cos^2\frac{x}{2}`,
    'Виразіть квадрат через cos x.',
    'Підставте x/2 у формулу пониження степеня. Знак перед косинусом визначте при x = 0.',
    '(1+cos(x))/2',
  ),
  'alg-trig-adv/tan-half': identity(
    'tan(x/2)',
    L`\tan\frac{x}{2}`,
    'Запишіть дріб через sin x та cos x.',
    'Помножте і чисельник, і знаменник на 2cos(x/2).',
    'sin(x)/(1+cos(x))',
  ),
  'alg-trig-adv/sum-product': identity(
    'sin(3x)+sin(x)',
    L`\sin 3x+\sin x`,
    'Перетворіть суму на добуток.',
    'Півсума кутів дорівнює 2x, а піврізниця дорівнює x.',
    '2sin(2x)cos(x)',
  ),
  'alg-trig-adv/product-sum': identity(
    'cos(3x)*cos(x)',
    L`\cos 3x\cos x`,
    'Перетворіть добуток на суму.',
    'Додайте косинуси суми й різниці аргументів та поділіть на два.',
    '(cos(4x)+cos(2x))/2',
  ),
  'alg-trig-adv/combined': identity(
    '2cos(x)^2+sin(x)^2',
    L`2\cos^2 x+\sin^2 x`,
    'Спростіть до виразу з одним квадратом.',
    'Відокремте суму квадратів синуса та косинуса.',
    '1+cos(x)^2',
  ),
  'alg-deriv/slope': derivative(
    '2x^2+1',
    L`f(x)=2x^2+1`,
    'Знайдіть нахил дотичної як функцію x.',
    'Стала зміщує графік по вертикалі, нахил залишається тим самим.',
    '4x',
  ),
  'alg-deriv/powers': derivative(
    'x^4-3x^2+5x',
    L`f(x)=x^4-3x^2+5x`,
    'Знайдіть похідну многочлена.',
    'Кожний показник стає множником, потім зменшується на 1.',
    '4x^3-6x+5',
  ),
  'alg-deriv/trig': derivative(
    '3sin(x)-cos(x)',
    L`f(x)=3\sin x-\cos x`,
    'Знайдіть похідну.',
    'Після диференціювання другого доданка два мінуси дадуть плюс.',
    '3cos(x)+sin(x)',
  ),
  'alg-deriv/exponential': derivative(
    '2^x+ln(x)',
    L`f(x)=2^x+\ln x,\quad x>0`,
    'Знайдіть похідну.',
    'Збережіть показникову функцію та помножте на логарифм основи.',
    '2^x*ln(2)+1/x',
  ),
  'alg-deriv/product': derivative(
    'x^2*sin(x)',
    L`f(x)=x^2\sin x`,
    'Знайдіть похідну добутку.',
    'У кожному доданку диференціюйте лише один множник.',
    '2x*sin(x)+x^2*cos(x)',
  ),
  'alg-deriv/quotient': derivative(
    'x/(1+x^2)',
    L`f(x)=\frac{x}{1+x^2}`,
    'Знайдіть похідну частки.',
    'Збережіть порядок віднімання й піднесіть знаменник до квадрата.',
    '(1-x^2)/(1+x^2)^2',
  ),
  'alg-deriv/chain': derivative(
    'sin(x^2+1)',
    L`f(x)=\sin(x^2+1)`,
    'Знайдіть похідну складеної функції.',
    'Після диференціювання синуса помножте на похідну аргументу.',
    '2x*cos(x^2+1)',
  ),
  'alg-deriv/extrema': derivative(
    'x^3-3x',
    L`f(x)=x^3-3x`,
    'Знайдіть похідну для пошуку критичних точок.',
    'Після перевірки похідної прирівняйте її до нуля. Де вона змінює знак?',
    '3x^2-3',
  ),
  'alg-integ/primitive': integral(
    '4x+3',
    L`\int(4x+3)\,dx`,
    'Запишіть загальну первісну.',
    'Знайдіть квадрат і лінійну функцію, похідні яких дорівнюють доданкам.',
    '2x^2+3x+C',
  ),
  'alg-integ/power-integral': integral(
    '3/x-x^2',
    L`\int\left(\frac{3}{x}-x^2\right)\,dx`,
    'Знайдіть первісну на кожному проміжку, де x ≠ 0.',
    'Для степеня −1 використовуйте ln(abs(x)).',
    '3ln(abs(x))-x^3/3+C',
  ),
  'alg-integ/table-int': integral(
    'e^x+sin(x)',
    L`\int(e^x+\sin x)\,dx`,
    'Знайдіть первісну суми.',
    'Похідна косинуса має мінус. Яким знаком його компенсувати?',
    'e^x-cos(x)+C',
  ),
  'alg-integ/linear-int': integral(
    '6x^2+3cos(x)-4',
    L`\int(6x^2+3\cos x-4)\,dx`,
    'Проінтегруйте три доданки.',
    'Стала −4 стає лінійним доданком. Довільну сталу додайте один раз.',
    '2x^3+3sin(x)-4x+C',
  ),
  'alg-integ/method': integral(
    '2x/(x^2+1)+cos(x)',
    L`\int\left(\frac{2x}{x^2+1}+\cos x\right)\,dx`,
    'Виберіть метод для кожного доданка та запишіть результат.',
    'У дробі чисельник є похідною знаменника. Для другого доданка достатньо таблиці.',
    'ln(x^2+1)+sin(x)+C',
  ),
  'alg-integ/linear-arg': integral(
    'cos(4x-1)',
    L`\int\cos(4x-1)\,dx`,
    'Знайдіть первісну.',
    'Похідна внутрішнього виразу дорівнює 4. Діліть на цей коефіцієнт.',
    'sin(4x-1)/4+C',
  ),
  'alg-integ/substitution': integral(
    '3x^2*exp(x^3)',
    L`\int 3x^2 e^{x^3}\,dx`,
    'Зробіть заміну та поверніться до x.',
    'Для t = x³ маємо dt = 3x² dx.',
    'exp(x^3)+C',
  ),
  'alg-integ/parts': integral(
    'x*sin(x)',
    L`\int x\sin x\,dx`,
    'Проінтегруйте частинами.',
    'Візьміть u = x, dv = sin x dx. Тоді v = −cos x. Перевірте обидва знаки.',
    'sin(x)-x*cos(x)+C',
  ),
  'alg-integ/trig-integral': integral(
    'cos(x)^2',
    L`\int \cos^2 x\,dx`,
    'Понизьте степінь і запишіть первісну.',
    'Замініть квадрат на (1 + cos 2x)/2. Зверніть увагу на множник при x.',
    'x/2+sin(2x)/4+C',
  ),
  'alg-integ/rational': integral(
    '1/(x*(x+1))',
    L`\int\frac{dx}{x(x+1)}`,
    'Відновіть первісну на кожному проміжку області визначення.',
    'Розкладіть дріб на 1/x − 1/(x+1). Для модуля використовуйте abs.',
    'ln(abs(x))-ln(abs(x+1))+C',
  ),
  'alg-integ/fundamental': integral(
    '3x^2+1',
    L`\int_0^2 (3x^2+1)\,dx`,
    'Запишіть первісну F(x), яку підставите у формулу Ньютона — Лейбніца.',
    'Коли перевірите первісну, обчисліть F(2) − F(0).',
    'x^3+x+C',
  ),
  'alg-integ/area': integral(
    'x-x^2',
    L`y=x,\quad y=x^2,\quad 0\le x\le1`,
    'Введіть первісну різниці верхньої та нижньої функцій.',
    'Між нулем та одиницею пряма проходить вище параболи.',
    'x^2/2-x^3/3+C',
  ),
  'alg-integ/rotation': integral(
    'pi*x^4',
    L`y=x^2,\quad 0\le x\le 1`,
    'Запишіть первісну площі перерізу для обертання навколо осі Ox.',
    'Диск має площу πr². Радіус тут дорівнює x².',
    'pi*x^5/5+C',
  ),
  'alg-integ/mixed': integral(
    '2x^3*exp(x^2)',
    L`\int 2x^3 e^{x^2}\,dx`,
    'Поєднайте заміну та інтегрування частинами.',
    'Після заміни t = x² дістанете інтеграл від t eᵗ. Спростіть його частинами.',
    '(x^2-1)*exp(x^2)+C',
  ),
};
